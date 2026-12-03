const express = require('express');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const {
      category = 'ALL',
      actionType = 'ALL',
      startDate = '',
      endDate = '',
      search = '',
      page = '1',
      limit = '50',
    } = req.query;

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * take;

    const where = { userId: req.user.id };
    if (category && category !== 'ALL') where.category = category;
    if (actionType && actionType !== 'ALL') where.actionType = actionType;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { description: { contains: q, mode: 'insensitive' } },
        { entityLabel: { contains: q, mode: 'insensitive' } },
        { actionType: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [activities, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          lead: { select: { id: true, code: true, company: true } },
          query: { select: { id: true, code: true, subject: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.activityLog.count({ where }),
    ]);

    res.json({
      success: true,
      activities,
      pagination: { page: pageNum, limit: take, total, totalPages: Math.ceil(total / take) },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
