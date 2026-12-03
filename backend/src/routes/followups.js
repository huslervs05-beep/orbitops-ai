const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { nextCode } = require('../services/codeGenerator');
const { logActivity } = require('../services/activityService');

const router = express.Router();

const createFollowUpSchema = z.object({
  leadId: z.string().min(1, 'Lead is required'),
  title: z.string().trim().min(2, 'Task description is required').max(300),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid due date is required'),
  channel: z.enum(['Email', 'Call', 'Meet']).default('Email'),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
  notes: z.string().max(2000).optional().nullable(),
});

const updateFollowUpSchema = z.object({
  title: z.string().trim().min(2).max(300).optional(),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v))).optional(),
  channel: z.enum(['Email', 'Call', 'Meet']).optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
  aiDraft: z.string().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { bucket = 'all', priority = 'ALL', search = '' } = req.query;
    const where = { userId: req.user.id };

    if (priority && priority !== 'ALL') {
      where.priority = priority;
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(startOfToday.getTime() + 86400000);

    if (bucket === 'overdue') {
      where.status = 'PENDING';
      where.dueDate = { lt: now };
    } else if (bucket === 'today') {
      where.status = 'PENDING';
      where.dueDate = { gte: startOfToday, lt: endOfToday };
    } else if (bucket === 'upcoming') {
      where.status = 'PENDING';
      where.dueDate = { gte: endOfToday };
    } else if (bucket === 'completed') {
      where.status = 'COMPLETED';
    } else if (bucket === 'pending') {
      where.status = 'PENDING';
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
        { lead: { company: { contains: q, mode: 'insensitive' } } },
        { lead: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const followUps = await prisma.followUp.findMany({
      where,
      include: {
        lead: { select: { id: true, code: true, name: true, company: true, email: true, status: true } },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    });

    // Bucket counts across all user follow-ups
    const all = await prisma.followUp.findMany({
      where: { userId: req.user.id },
      select: { status: true, dueDate: true },
    });

    const counts = {
      all: all.length,
      overdue: all.filter((f) => f.status === 'PENDING' && new Date(f.dueDate) < now).length,
      today: all.filter(
        (f) => f.status === 'PENDING' && new Date(f.dueDate) >= startOfToday && new Date(f.dueDate) < endOfToday
      ).length,
      upcoming: all.filter((f) => f.status === 'PENDING' && new Date(f.dueDate) >= endOfToday).length,
      completed: all.filter((f) => f.status === 'COMPLETED').length,
    };

    res.json({ success: true, followUps, counts });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createFollowUpSchema.parse(req.body);
    const lead = await prisma.lead.findFirst({
      where: { id: data.leadId, ownerId: req.user.id },
    });
    if (!lead) throw new AppError('Associated lead not found', 404);

    const existingCodes = (
      await prisma.followUp.findMany({ where: { userId: req.user.id }, select: { code: true } })
    ).map((f) => f.code);
    const code = nextCode('FU', existingCodes, 201, 3);

    const followUp = await prisma.followUp.create({
      data: {
        code,
        leadId: lead.id,
        userId: req.user.id,
        title: data.title,
        dueDate: new Date(data.dueDate),
        channel: data.channel,
        priority: data.priority,
        notes: data.notes || null,
      },
      include: {
        lead: { select: { id: true, code: true, name: true, company: true, email: true, status: true } },
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'FOLLOWUP_CREATED',
      category: 'Follow-up',
      description: `Scheduled follow-up ${followUp.code} for ${lead.company}: ${followUp.title}`,
      entityType: 'FollowUp',
      entityId: followUp.id,
      entityLabel: `${lead.company} (${followUp.code})`,
      leadId: lead.id,
    });

    res.status(201).json({ success: true, followUp });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.followUp.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: { lead: true },
    });
    if (!existing) throw new AppError('Follow-up not found', 404);

    const data = updateFollowUpSchema.parse(req.body);
    const nextStatus = data.status ?? existing.status;

    const updated = await prisma.followUp.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.dueDate !== undefined ? { dueDate: new Date(data.dueDate) } : {}),
        ...(data.channel !== undefined ? { channel: data.channel } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.aiDraft !== undefined ? { aiDraft: data.aiDraft } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
        ...(data.status === 'PENDING' ? { completedAt: null } : {}),
      },
      include: {
        lead: { select: { id: true, code: true, name: true, company: true, email: true, status: true } },
      },
    });

    let actionType = 'FOLLOWUP_UPDATED';
    let desc = `Updated follow-up ${updated.code} for ${existing.lead.company}`;
    if (nextStatus === 'COMPLETED' && existing.status !== 'COMPLETED') {
      actionType = 'FOLLOWUP_COMPLETED';
      desc = `Completed follow-up ${updated.code} for ${existing.lead.company}`;
    } else if (data.dueDate && new Date(data.dueDate).getTime() !== existing.dueDate.getTime()) {
      actionType = 'FOLLOWUP_RESCHEDULED';
      desc = `Rescheduled follow-up ${updated.code} for ${existing.lead.company}`;
    }

    await logActivity({
      userId: req.user.id,
      actionType,
      category: 'Follow-up',
      description: desc,
      entityType: 'FollowUp',
      entityId: updated.id,
      entityLabel: `${existing.lead.company} (${updated.code})`,
      leadId: existing.leadId,
    });

    res.json({ success: true, followUp: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.followUp.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: { lead: true },
    });
    if (!existing) throw new AppError('Follow-up not found', 404);

    await prisma.followUp.delete({ where: { id: existing.id } });
    await logActivity({
      userId: req.user.id,
      actionType: 'FOLLOWUP_DELETED',
      category: 'Follow-up',
      description: `Deleted follow-up ${existing.code} (${existing.lead.company})`,
      entityType: 'FollowUp',
      entityId: existing.id,
      entityLabel: existing.code,
      leadId: existing.leadId,
    });

    res.json({ success: true, deletedId: existing.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
