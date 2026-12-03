const express = require('express');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { computeOperationalMetrics } = require('../services/metricsService');
const { logActivity } = require('../services/activityService');
const aiClient = require('../services/aiClient');

const router = express.Router();

function resolveRange(period, startQuery, endQuery) {
  const now = new Date();
  let startDate = null;
  let endDate = endQuery ? new Date(endQuery) : now;

  if (startQuery) {
    startDate = new Date(startQuery);
  } else if (period === 'daily') {
    startDate = new Date(now.getTime() - 1 * 86400000);
  } else if (period === 'weekly') {
    startDate = new Date(now.getTime() - 7 * 86400000);
  } else if (period === 'monthly') {
    startDate = new Date(now.getTime() - 30 * 86400000);
  }

  return { startDate, endDate };
}

async function buildReport(req, period) {
  const { startDate, endDate } = resolveRange(period, req.query.startDate, req.query.endDate);
  const metrics = await computeOperationalMetrics(req.user.id, { startDate, endDate });
  const activityCount = await prisma.activityLog.count({
    where: {
      userId: req.user.id,
      ...(startDate ? { createdAt: { gte: startDate, lte: endDate } } : {}),
    },
  });

  const payloadMetrics = { ...metrics, activityEvents: activityCount };
  const [summary, insights] = await Promise.all([
    aiClient.summarizeReport(period, payloadMetrics),
    aiClient.generateInsights(period, payloadMetrics),
  ]);

  return {
    period,
    range: {
      startDate: startDate ? startDate.toISOString() : null,
      endDate: endDate.toISOString(),
    },
    metrics: payloadMetrics,
    aiSummary: summary,
    aiInsights: insights,
  };
}

router.get('/overview', requireAuth, async (req, res, next) => {
  try {
    const period = req.query.period || 'overview';
    const report = await buildReport(req, period);
    res.json({ success: true, ...report });
  } catch (err) {
    next(err);
  }
});

router.get('/weekly', requireAuth, async (req, res, next) => {
  try {
    const report = await buildReport(req, 'weekly');
    res.json({ success: true, ...report });
  } catch (err) {
    next(err);
  }
});

router.get('/monthly', requireAuth, async (req, res, next) => {
  try {
    const report = await buildReport(req, 'monthly');
    res.json({ success: true, ...report });
  } catch (err) {
    next(err);
  }
});

router.get('/export', requireAuth, async (req, res, next) => {
  try {
    const period = req.query.period || 'overview';
    const { startDate, endDate } = resolveRange(period, req.query.startDate, req.query.endDate);
    const metrics = await computeOperationalMetrics(req.user.id, { startDate, endDate });

    const rows = [
      ['Metric', 'Value'],
      ['Report Period', period],
      ['Total Leads', metrics.totalLeads],
      ['New Leads', metrics.newLeads],
      ['Contacted Leads', metrics.contactedLeads],
      ['Interested Leads', metrics.interestedLeads],
      ['Qualified Leads', metrics.qualifiedLeads],
      ['Converted Leads', metrics.convertedLeads],
      ['Lost Leads', metrics.lostLeads],
      ['Conversion Rate (%)', metrics.conversionRate],
      ['Total Pipeline Value ($)', metrics.totalPipelineValue],
      ['Pending Follow-ups', metrics.pendingFollowUps],
      ['Completed Follow-ups', metrics.completedFollowUps],
      ['Overdue Follow-ups', metrics.overdueFollowUps],
      ['Total Customer Queries', metrics.totalQueries],
      ['Resolved Queries', metrics.resolvedQueries],
      ['High-Priority Queries', metrics.highPriorityQueries],
      ['Pending Approvals', metrics.pendingApprovals],
      ['Approved Actions', metrics.approvedCount],
      ['Rejected Actions', metrics.rejectedCount],
    ];

    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');

    await logActivity({
      userId: req.user.id,
      actionType: 'REPORT_GENERATED',
      category: 'Report',
      description: `Exported ${period} operational report CSV`,
      entityType: 'Report',
      entityLabel: `${period} CSV`,
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="orbitops-${period}-report.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
