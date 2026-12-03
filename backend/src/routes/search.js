const express = require('express');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ success: true, leads: [], followUps: [], queries: [], approvals: [] });

    const [leads, followUps, queries, approvals] = await Promise.all([
      prisma.lead.findMany({
        where: {
          ownerId: req.user.id,
          OR: [
            { company: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
      }),
      prisma.followUp.findMany({
        where: {
          userId: req.user.id,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        },
        include: { lead: { select: { company: true } } },
        take: 5,
      }),
      prisma.customerQuery.findMany({
        where: {
          createdById: req.user.id,
          OR: [
            { subject: { contains: q, mode: 'insensitive' } },
            { customerName: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
      }),
      prisma.approval.findMany({
        where: {
          createdById: req.user.id,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
      }),
    ]);

    res.json({ success: true, leads, followUps, queries, approvals });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
