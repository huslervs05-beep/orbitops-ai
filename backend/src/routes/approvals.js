const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { nextCode } = require('../services/codeGenerator');
const { logActivity, createNotification } = require('../services/activityService');

const router = express.Router();

const createApprovalSchema = z.object({
  actionType: z.enum(['FOLLOW_UP_MESSAGE', 'QUERY_RESPONSE', 'OPERATIONAL_ACTION']),
  title: z.string().trim().min(2).max(200),
  aiRecommendation: z.string().trim().min(2).max(2000),
  proposedContent: z.string().trim().min(2).max(6000),
  leadId: z.string().optional().nullable(),
  followUpId: z.string().optional().nullable(),
  queryId: z.string().optional().nullable(),
  entityLabel: z.string().optional().nullable(),
  isAiFallback: z.boolean().optional().default(false),
});

const editApprovalSchema = z.object({
  editedContent: z.string().trim().min(1).max(6000),
});

async function dispatchOptionalWebhook(webhookUrl, payload) {
  if (!webhookUrl) return 'Executed internally (no external n8n webhook configured)';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return res.ok
      ? `Executed & dispatched to n8n webhook (HTTP ${res.status})`
      : `Executed internally; n8n webhook returned HTTP ${res.status}`;
  } catch (err) {
    return `Executed internally; n8n webhook unreachable (${err.message})`;
  } finally {
    clearTimeout(timer);
  }
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status = 'ALL' } = req.query;
    const where = { createdById: req.user.id };
    if (['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      where.status = status;
    }

    const approvals = await prisma.approval.findMany({
      where,
      include: {
        lead: { select: { id: true, code: true, company: true, name: true, email: true } },
        followUp: { select: { id: true, code: true, title: true, channel: true } },
        query: { select: { id: true, code: true, subject: true, customerName: true } },
        reviewedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({ success: true, approvals });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createApprovalSchema.parse(req.body);
    const existingCodes = (
      await prisma.approval.findMany({ where: { createdById: req.user.id }, select: { code: true } })
    ).map((a) => a.code);
    const code = nextCode('APR', existingCodes, 901, 3);

    const approval = await prisma.approval.create({
      data: {
        code,
        actionType: data.actionType,
        title: data.title,
        aiRecommendation: data.aiRecommendation,
        proposedContent: data.proposedContent,
        isAiFallback: data.isAiFallback,
        leadId: data.leadId || null,
        followUpId: data.followUpId || null,
        queryId: data.queryId || null,
        entityLabel: data.entityLabel || null,
        createdById: req.user.id,
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'APPROVAL_CREATED',
      category: 'Approval',
      description: `Queued ${approval.code} (${approval.actionType}) for human approval: ${approval.title}`,
      entityType: 'Approval',
      entityId: approval.id,
      entityLabel: approval.entityLabel || approval.code,
      leadId: approval.leadId,
      queryId: approval.queryId,
    });

    res.status(201).json({ success: true, approval });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.approval.findFirst({
      where: { id: req.params.id, createdById: req.user.id },
    });
    if (!existing) throw new AppError('Approval item not found', 404);
    if (existing.status !== 'PENDING') {
      throw new AppError('Only pending approvals can be edited', 400);
    }

    const { editedContent } = editApprovalSchema.parse(req.body);
    const updated = await prisma.approval.update({
      where: { id: existing.id },
      data: { editedContent },
    });
    res.json({ success: true, approval: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/approve', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.approval.findFirst({
      where: { id: req.params.id, createdById: req.user.id },
      include: { lead: true, followUp: true, query: true },
    });
    if (!existing) throw new AppError('Approval item not found', 404);
    if (existing.status !== 'PENDING') {
      throw new AppError(`Approval ${existing.code} is already ${existing.status}`, 400);
    }

    const finalContent =
      (req.body && typeof req.body.editedContent === 'string' && req.body.editedContent.trim()) ||
      existing.editedContent ||
      existing.proposedContent;

    const actionsExecuted = [];

    if (existing.actionType === 'FOLLOW_UP_MESSAGE' && existing.followUpId) {
      await prisma.followUp.update({
        where: { id: existing.followUpId },
        data: { status: 'COMPLETED', completedAt: new Date(), aiDraft: finalContent },
      });
      actionsExecuted.push(`Follow-up ${existing.followUp?.code || existing.followUpId} marked COMPLETED`);
    }

    if (existing.actionType === 'QUERY_RESPONSE' && existing.queryId) {
      await prisma.customerQuery.update({
        where: { id: existing.queryId },
        data: { status: 'RESOLVED', aiSuggestedResponse: finalContent },
      });
      actionsExecuted.push(`Customer query ${existing.query?.code || existing.queryId} marked RESOLVED`);
    }

    if (existing.actionType === 'OPERATIONAL_ACTION' && existing.leadId && !actionsExecuted.length) {
      actionsExecuted.push(`Operational action authorized for ${existing.lead?.company || existing.entityLabel}`);
    }

    const webhookUrl = req.user.n8nWebhookUrl || env.n8nWebhookUrl;
    const webhookStatus = await dispatchOptionalWebhook(webhookUrl, {
      event: 'orbitops.approval.approved',
      approvalCode: existing.code,
      actionType: existing.actionType,
      entityLabel: existing.entityLabel,
      approvedContent: finalContent,
      approvedBy: req.user.email,
      approvedAt: new Date().toISOString(),
    });

    const executionResult = [...actionsExecuted, webhookStatus].filter(Boolean).join(' · ');

    const updated = await prisma.approval.update({
      where: { id: existing.id },
      data: {
        status: 'APPROVED',
        editedContent: finalContent,
        reviewedById: req.user.id,
        reviewedAt: new Date(),
        executedAt: new Date(),
        executionResult,
      },
      include: {
        lead: { select: { id: true, code: true, company: true } },
        followUp: { select: { id: true, code: true, status: true } },
        query: { select: { id: true, code: true, status: true } },
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'APPROVAL_APPROVED',
      category: 'Approval',
      description: `Approved & executed ${updated.code}: ${updated.title}`,
      entityType: 'Approval',
      entityId: updated.id,
      entityLabel: updated.entityLabel || updated.code,
      leadId: updated.leadId,
      queryId: updated.queryId,
      metadata: { executionResult },
    });

    await createNotification({
      userId: req.user.id,
      title: `Action Executed: ${updated.code}`,
      message: executionResult,
      type: 'APPROVAL',
      link: '/app/approvals',
    });

    res.json({ success: true, approval: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reject', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.approval.findFirst({
      where: { id: req.params.id, createdById: req.user.id },
    });
    if (!existing) throw new AppError('Approval item not found', 404);
    if (existing.status !== 'PENDING') {
      throw new AppError(`Approval ${existing.code} is already ${existing.status}`, 400);
    }

    const reason = (req.body && req.body.reason) || 'Rejected by operator';

    const updated = await prisma.approval.update({
      where: { id: existing.id },
      data: {
        status: 'REJECTED',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
        executionResult: `Not executed (${reason})`,
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'APPROVAL_REJECTED',
      category: 'Approval',
      description: `Rejected ${updated.code}: ${updated.title} (no external action executed)`,
      entityType: 'Approval',
      entityId: updated.id,
      entityLabel: updated.entityLabel || updated.code,
      leadId: updated.leadId,
      queryId: updated.queryId,
    });

    res.json({ success: true, approval: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
