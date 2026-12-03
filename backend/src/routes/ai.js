const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { nextCode } = require('../services/codeGenerator');
const { logActivity, createNotification } = require('../services/activityService');
const { computeOperationalMetrics } = require('../services/metricsService');
const aiClient = require('../services/aiClient');

const router = express.Router();

router.get('/status', requireAuth, async (req, res) => {
  const status = await aiClient.getAIStatus();
  res.json({ success: true, aiStatus: status });
});

router.post('/score-lead', requireAuth, async (req, res, next) => {
  try {
    const { leadId } = z.object({ leadId: z.string().min(1) }).parse(req.body);
    const lead = await prisma.lead.findFirst({ where: { id: leadId, ownerId: req.user.id } });
    if (!lead) throw new AppError('Lead not found', 404);

    const [scored, categorized] = await Promise.all([
      aiClient.scoreLead({
        name: lead.name,
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        company: lead.company,
        source: lead.source,
        industry: lead.industry,
        notes: lead.notes,
        dealValue: lead.dealValue,
        status: lead.status,
      }),
      aiClient.categorizeLead({
        name: lead.name,
        company: lead.company,
        source: lead.source,
        industry: lead.industry,
        dealValue: lead.dealValue,
      }),
    ]);

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        leadScore: scored.score,
        priority: scored.priority,
        category: categorized.category,
        aiSummary: categorized.summary,
      },
    });

    const aiRecord = await prisma.aIResult.create({
      data: {
        serviceType: 'LEAD_SCORING',
        modelUsed: scored.modelUsed,
        isFallback: Boolean(scored.isFallback),
        promptSummary: `Scored ${lead.company} (${lead.code})`,
        outputJson: { scored, categorized },
        leadId: lead.id,
        userId: req.user.id,
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'AI_RECOMMENDATION',
      category: 'AI',
      description: `AI scored ${lead.company} (${lead.code}) at ${scored.score}/100 (${scored.priority})${scored.isFallback ? ' [Demo Fallback]' : ''}`,
      entityType: 'Lead',
      entityId: lead.id,
      entityLabel: lead.company,
      leadId: lead.id,
    });

    res.json({ success: true, lead: updated, result: scored, categorization: categorized, aiResult: aiRecord });
  } catch (err) {
    next(err);
  }
});

router.post('/generate-followup', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        leadId: z.string().min(1),
        followUpId: z.string().optional().nullable(),
        taskTitle: z.string().optional(),
        channel: z.enum(['Email', 'Call', 'Meet']).default('Email'),
        queueForApproval: z.boolean().default(true),
      })
      .parse(req.body);

    const lead = await prisma.lead.findFirst({
      where: { id: body.leadId, ownerId: req.user.id },
      include: { followUps: { orderBy: { createdAt: 'desc' }, take: 5 } },
    });
    if (!lead) throw new AppError('Lead not found', 404);

    const history = lead.followUps.map((f) => `${f.code}: ${f.title} (${f.status})`);

    const [generated, recommended] = await Promise.all([
      aiClient.generateFollowUp({
        lead: {
          name: lead.name,
          email: lead.email || undefined,
          company: lead.company,
          industry: lead.industry,
          notes: lead.notes,
          dealValue: lead.dealValue,
          status: lead.status,
        },
        taskTitle: body.taskTitle,
        channel: body.channel,
        history,
      }),
      aiClient.recommendFollowUp({
        name: lead.name,
        company: lead.company,
        status: lead.status,
        dealValue: lead.dealValue,
      }),
    ]);

    const recDate = new Date(Date.now() + (generated.recommendedDaysFromNow || 2) * 86400000);

    if (body.followUpId) {
      await prisma.followUp.updateMany({
        where: { id: body.followUpId, userId: req.user.id },
        data: { aiDraft: generated.messageDraft, recommendedNextDate: recDate },
      });
    }

    await prisma.aIResult.create({
      data: {
        serviceType: 'FOLLOWUP_DRAFT',
        modelUsed: generated.modelUsed,
        isFallback: Boolean(generated.isFallback),
        promptSummary: `Generated follow-up draft for ${lead.company}`,
        outputJson: { generated, recommended, recommendedNextDate: recDate.toISOString() },
        leadId: lead.id,
        userId: req.user.id,
      },
    });

    let approval = null;
    if (body.queueForApproval) {
      const existingCodes = (
        await prisma.approval.findMany({ where: { createdById: req.user.id }, select: { code: true } })
      ).map((a) => a.code);
      const code = nextCode('APR', existingCodes, 901, 3);

      approval = await prisma.approval.create({
        data: {
          code,
          actionType: 'FOLLOW_UP_MESSAGE',
          title: `Follow-up Draft: ${lead.company} (${generated.subject})`,
          aiRecommendation: generated.rationale,
          proposedContent: generated.messageDraft,
          isAiFallback: Boolean(generated.isFallback),
          leadId: lead.id,
          followUpId: body.followUpId || null,
          entityLabel: `${lead.company} (${lead.code})`,
          createdById: req.user.id,
        },
      });

      await createNotification({
        userId: req.user.id,
        title: `Approval Queued: ${approval.code}`,
        message: `AI drafted a follow-up for ${lead.company}. Review before sending.`,
        type: 'APPROVAL',
        link: '/app/approvals',
      });
    }

    await logActivity({
      userId: req.user.id,
      actionType: 'AI_RECOMMENDATION',
      category: 'AI',
      description: `AI generated follow-up draft for ${lead.company} and queued ${approval ? approval.code : 'preview'} for human approval`,
      entityType: 'Lead',
      entityId: lead.id,
      entityLabel: lead.company,
      leadId: lead.id,
    });

    res.json({
      success: true,
      draft: generated,
      recommendation: recommended,
      recommendedNextDate: recDate.toISOString(),
      approval,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/classify-query', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        queryId: z.string().optional(),
        customerName: z.string().optional(),
        subject: z.string().optional(),
        message: z.string().optional(),
      })
      .parse(req.body);

    let queryRecord = null;
    if (body.queryId) {
      queryRecord = await prisma.customerQuery.findFirst({
        where: { id: body.queryId, createdById: req.user.id },
      });
      if (!queryRecord) throw new AppError('Customer query not found', 404);
    }

    const payload = {
      customerName: body.customerName || queryRecord?.customerName || 'Customer',
      subject: body.subject || queryRecord?.subject || '',
      message: body.message || queryRecord?.message || '',
    };
    if (!payload.subject || !payload.message) {
      throw new AppError('Subject and message are required for classification', 400);
    }

    const classification = await aiClient.classifyQuery(payload);

    if (queryRecord) {
      queryRecord = await prisma.customerQuery.update({
        where: { id: queryRecord.id },
        data: {
          category: classification.category,
          priority: classification.priority,
          urgencyScore: classification.urgencyScore,
          sentiment: classification.sentiment,
          aiNextAction: classification.nextAction,
        },
      });
    }

    await prisma.aIResult.create({
      data: {
        serviceType: 'QUERY_CLASSIFICATION',
        modelUsed: classification.modelUsed,
        isFallback: Boolean(classification.isFallback),
        promptSummary: `Classified query ${queryRecord?.code || payload.subject}`,
        outputJson: classification,
        queryId: queryRecord?.id || null,
        userId: req.user.id,
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'AI_RECOMMENDATION',
      category: 'AI',
      description: `AI classified query ${queryRecord?.code || ''} as ${classification.category} (${classification.priority})`,
      entityType: 'CustomerQuery',
      entityId: queryRecord?.id || null,
      entityLabel: queryRecord?.code || payload.subject,
      queryId: queryRecord?.id || null,
    });

    res.json({ success: true, classification, query: queryRecord });
  } catch (err) {
    next(err);
  }
});

router.post('/generate-response', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        queryId: z.string().min(1),
        queueForApproval: z.boolean().default(true),
      })
      .parse(req.body);

    const queryRecord = await prisma.customerQuery.findFirst({
      where: { id: body.queryId, createdById: req.user.id },
      include: { lead: true },
    });
    if (!queryRecord) throw new AppError('Customer query not found', 404);

    const draft = await aiClient.generateQueryResponse({
      customerName: queryRecord.customerName,
      subject: queryRecord.subject,
      message: queryRecord.message,
      category: queryRecord.category,
      priority: queryRecord.priority,
      companyContext: queryRecord.lead?.company || '',
    });

    const updatedQuery = await prisma.customerQuery.update({
      where: { id: queryRecord.id },
      data: {
        aiSuggestedResponse: draft.responseDraft,
        aiNextAction: draft.nextAction,
      },
    });

    await prisma.aIResult.create({
      data: {
        serviceType: 'QUERY_RESPONSE',
        modelUsed: draft.modelUsed,
        isFallback: Boolean(draft.isFallback),
        promptSummary: `Drafted reply for ${queryRecord.code}`,
        outputJson: draft,
        queryId: queryRecord.id,
        userId: req.user.id,
      },
    });

    let approval = null;
    if (body.queueForApproval) {
      const existingCodes = (
        await prisma.approval.findMany({ where: { createdById: req.user.id }, select: { code: true } })
      ).map((a) => a.code);
      const code = nextCode('APR', existingCodes, 901, 3);

      approval = await prisma.approval.create({
        data: {
          code,
          actionType: 'QUERY_RESPONSE',
          title: `Query Reply: ${queryRecord.code} — ${queryRecord.subject}`,
          aiRecommendation: draft.nextAction,
          proposedContent: draft.responseDraft,
          isAiFallback: Boolean(draft.isFallback),
          leadId: queryRecord.leadId,
          queryId: queryRecord.id,
          entityLabel: `${queryRecord.customerName} (${queryRecord.code})`,
          createdById: req.user.id,
        },
      });
    }

    await logActivity({
      userId: req.user.id,
      actionType: 'AI_RECOMMENDATION',
      category: 'AI',
      description: `AI drafted response for ${queryRecord.code} and queued ${approval ? approval.code : 'draft'} for human approval`,
      entityType: 'CustomerQuery',
      entityId: queryRecord.id,
      entityLabel: queryRecord.code,
      queryId: queryRecord.id,
    });

    res.json({ success: true, draft, query: updatedQuery, approval });
  } catch (err) {
    next(err);
  }
});

router.post('/generate-insights', requireAuth, async (req, res, next) => {
  try {
    const period = (req.body && req.body.period) || 'overview';
    const metrics = await computeOperationalMetrics(req.user.id);
    const insights = await aiClient.generateInsights(period, metrics);

    const saved = await prisma.aIResult.create({
      data: {
        serviceType: 'BUSINESS_INSIGHTS',
        modelUsed: insights.modelUsed,
        isFallback: Boolean(insights.isFallback),
        promptSummary: `Generated ${period} business insights`,
        outputJson: insights,
        userId: req.user.id,
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'AI_RECOMMENDATION',
      category: 'AI',
      description: `Generated AI business insights for ${period} operations${insights.isFallback ? ' [Demo Fallback]' : ''}`,
      entityType: 'AIResult',
      entityId: saved.id,
      entityLabel: period,
    });

    res.json({ success: true, insights, metrics });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
