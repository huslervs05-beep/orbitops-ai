const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { nextCode } = require('../services/codeGenerator');
const { logActivity } = require('../services/activityService');
const aiClient = require('../services/aiClient');

const router = express.Router();

const CATEGORIES = ['PAYMENT', 'ORDER', 'DELIVERY', 'PRODUCT', 'TECHNICAL', 'ACCOUNT', 'REFUND', 'GENERAL'];
const STATUSES = ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'WAITING', 'RESOLVED'];
const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

const createQuerySchema = z.object({
  customerName: z.string().trim().min(1, 'Customer name is required').max(140),
  customerEmail: z.string().trim().email().optional().or(z.literal('')).nullable(),
  subject: z.string().trim().min(2, 'Subject is required').max(220),
  message: z.string().trim().min(3, 'Query message is required').max(5000),
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).default('NEW'),
  leadId: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  autoClassify: z.boolean().default(true),
});

const updateQuerySchema = z.object({
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).optional(),
  assignedToId: z.string().optional().nullable(),
  aiSuggestedResponse: z.string().max(6000).optional().nullable(),
  aiNextAction: z.string().max(1000).optional().nullable(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search = '', category = 'ALL', status = 'ALL', priority = 'ALL' } = req.query;
    const where = { createdById: req.user.id };

    if (category !== 'ALL' && CATEGORIES.includes(category)) where.category = category;
    if (status !== 'ALL' && STATUSES.includes(status)) where.status = status;
    if (priority !== 'ALL' && PRIORITIES.includes(priority)) where.priority = priority;
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { code: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
        { message: { contains: q, mode: 'insensitive' } },
      ];
    }

    const queries = await prisma.customerQuery.findMany({
      where,
      include: {
        lead: { select: { id: true, code: true, company: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        approvals: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    res.json({ success: true, queries });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createQuerySchema.parse(req.body);
    const existingCodes = (
      await prisma.customerQuery.findMany({ where: { createdById: req.user.id }, select: { code: true } })
    ).map((q) => q.code);
    const code = nextCode('QRY', existingCodes, 881, 3);

    let category = data.category;
    let priority = data.priority;
    let urgencyScore = 50;
    let sentiment = 'Neutral';
    let aiNextAction = null;
    let aiClassification = null;

    if (data.autoClassify || !category || !priority) {
      aiClassification = await aiClient.classifyQuery({
        customerName: data.customerName,
        subject: data.subject,
        message: data.message,
      });
      if (!category) category = aiClassification.category;
      if (!priority) priority = aiClassification.priority;
      urgencyScore = aiClassification.urgencyScore;
      sentiment = aiClassification.sentiment;
      aiNextAction = aiClassification.nextAction;
    }

    const draftRes = await aiClient.generateQueryResponse({
      customerName: data.customerName,
      subject: data.subject,
      message: data.message,
      category: category || 'GENERAL',
      priority: priority || 'MEDIUM',
    });

    const query = await prisma.customerQuery.create({
      data: {
        code,
        customerName: data.customerName,
        customerEmail: data.customerEmail || null,
        subject: data.subject,
        message: data.message,
        category: category || 'GENERAL',
        priority: priority || 'MEDIUM',
        urgencyScore,
        sentiment,
        status: data.assignedToId ? 'ASSIGNED' : data.status,
        aiSuggestedResponse: draftRes.responseDraft,
        aiNextAction: aiNextAction || draftRes.nextAction,
        leadId: data.leadId || null,
        assignedToId: data.assignedToId || req.user.id,
        createdById: req.user.id,
      },
      include: {
        lead: { select: { id: true, code: true, company: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
    });

    if (aiClassification) {
      await prisma.aIResult.create({
        data: {
          serviceType: 'QUERY_CLASSIFICATION',
          modelUsed: aiClassification.modelUsed,
          isFallback: Boolean(aiClassification.isFallback),
          promptSummary: `Classified ${query.code}: ${query.subject}`,
          outputJson: aiClassification,
          queryId: query.id,
          leadId: query.leadId,
          userId: req.user.id,
        },
      });
    }

    await logActivity({
      userId: req.user.id,
      actionType: 'QUERY_CREATED',
      category: 'Query',
      description: `Created query ${query.code} (${query.category} · ${query.priority}) from ${query.customerName}`,
      entityType: 'CustomerQuery',
      entityId: query.id,
      entityLabel: `${query.code} · ${query.subject}`,
      queryId: query.id,
      leadId: query.leadId,
    });

    res.status(201).json({ success: true, query, aiClassification, aiDraft: draftRes });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const query = await prisma.customerQuery.findFirst({
      where: { id: req.params.id, createdById: req.user.id },
      include: {
        lead: true,
        assignedTo: { select: { id: true, name: true, email: true } },
        approvals: { orderBy: { createdAt: 'desc' } },
        activityLogs: { orderBy: { createdAt: 'desc' } },
        aiResults: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!query) throw new AppError('Customer query not found', 404);
    res.json({ success: true, query });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.customerQuery.findFirst({
      where: { id: req.params.id, createdById: req.user.id },
    });
    if (!existing) throw new AppError('Customer query not found', 404);

    const data = updateQuerySchema.parse(req.body);
    const updated = await prisma.customerQuery.update({
      where: { id: existing.id },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId || null } : {}),
        ...(data.aiSuggestedResponse !== undefined ? { aiSuggestedResponse: data.aiSuggestedResponse } : {}),
        ...(data.aiNextAction !== undefined ? { aiNextAction: data.aiNextAction } : {}),
      },
      include: {
        lead: { select: { id: true, code: true, company: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        approvals: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'QUERY_UPDATED',
      category: 'Query',
      description:
        data.status && data.status !== existing.status
          ? `Changed query ${updated.code} status from ${existing.status} to ${updated.status}`
          : `Updated query ${updated.code}`,
      entityType: 'CustomerQuery',
      entityId: updated.id,
      entityLabel: `${updated.code} · ${updated.subject}`,
      queryId: updated.id,
      leadId: updated.leadId,
    });

    res.json({ success: true, query: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
