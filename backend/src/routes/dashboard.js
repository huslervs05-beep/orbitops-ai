const express = require('express');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { computeOperationalMetrics } = require('../services/metricsService');
const aiClient = require('../services/aiClient');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [
      metrics,
      recentLeads,
      upcomingFollowUps,
      recentQueries,
      pendingApprovalsList,
      recentActivity,
      latestAiInsight,
      aiStatus,
    ] = await Promise.all([
      computeOperationalMetrics(userId),
      prisma.lead.findMany({
        where: { ownerId: userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.followUp.findMany({
        where: { userId, status: 'PENDING' },
        include: { lead: { select: { id: true, code: true, company: true, name: true } } },
        orderBy: { dueDate: 'asc' },
        take: 6,
      }),
      prisma.customerQuery.findMany({
        where: { createdById: userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.approval.findMany({
        where: { createdById: userId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        take: 4,
      }),
      prisma.activityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      prisma.aIResult.findFirst({
        where: { userId, serviceType: 'BUSINESS_INSIGHTS' },
        orderBy: { createdAt: 'desc' },
      }),
      aiClient.getAIStatus(),
    ]);

    let insights;
    if (latestAiInsight && !latestAiInsight.isFallback) {
      insights = {
        ...latestAiInsight.outputJson,
        modelUsed: latestAiInsight.modelUsed,
        isFallback: latestAiInsight.isFallback,
        generatedAt: latestAiInsight.createdAt,
      };
    } else {
      insights = await aiClient.generateInsights('overview', metrics);
      if (insights && !insights.isFallback) {
        const saved = await prisma.aIResult.create({
          data: {
            serviceType: 'BUSINESS_INSIGHTS',
            modelUsed: insights.modelUsed,
            isFallback: false,
            promptSummary: 'Generated overview business insights',
            outputJson: insights,
            userId,
          },
        });
        insights.generatedAt = saved.createdAt;
      }
    }

    const leadStatusChart = [
      { label: 'New', key: 'NEW', count: metrics.newLeads },
      { label: 'Contacted', key: 'CONTACTED', count: metrics.contactedLeads },
      { label: 'Interested', key: 'INTERESTED', count: metrics.interestedLeads },
      { label: 'Qualified', key: 'QUALIFIED', count: metrics.qualifiedLeads },
      { label: 'Converted', key: 'CONVERTED', count: metrics.convertedLeads },
      { label: 'Lost', key: 'LOST', count: metrics.lostLeads },
    ];

    const followUpChart = [
      { label: 'Overdue', count: metrics.overdueFollowUps, tone: 'error' },
      {
        label: 'Scheduled',
        count: Math.max(0, metrics.pendingFollowUps - metrics.overdueFollowUps),
        tone: 'primary',
      },
      { label: 'Completed', count: metrics.completedFollowUps, tone: 'success' },
    ];

    const queryByCategoryMap = {};
    for (const q of await prisma.customerQuery.findMany({
      where: { createdById: userId },
      select: { category: true, status: true, priority: true },
    })) {
      queryByCategoryMap[q.category] = (queryByCategoryMap[q.category] || 0) + 1;
    }
    const queryChart = Object.entries(queryByCategoryMap).map(([category, count]) => ({
      category,
      count,
    }));

    res.json({
      success: true,
      metrics,
      charts: {
        leadConversion: leadStatusChart,
        followUpStatus: followUpChart,
        queryOverview: queryChart,
      },
      recentLeads,
      upcomingFollowUps,
      recentQueries,
      pendingApprovals: pendingApprovalsList,
      recentActivity,
      insights,
      aiStatus,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
