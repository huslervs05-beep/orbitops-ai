const env = require('../config/env');

const FALLBACK_NOTICE =
  'Demo fallback mode active (AI service or GEMINI_API_KEY unavailable). Results are deterministic heuristics, not live Gemini AI.';

async function postAI(endpoint, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs);
  try {
    const res = await fetch(`${env.aiServiceUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`AI service responded with HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getAIStatus() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${env.aiServiceUrl}/health`, { signal: controller.signal });
    if (!res.ok) throw new Error('Health check failed');
    const data = await res.json();
    return { reachable: true, ...data };
  } catch (err) {
    return {
      reachable: false,
      status: 'unreachable',
      geminiConfigured: false,
      model: 'local-backend-fallback',
      mode: 'demo-fallback',
      error: err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function scoreLead(lead) {
  try {
    return await postAI('/ai/score-lead', lead);
  } catch {
    let score = 45;
    if ((lead.dealValue || 0) >= 200000) score += 25;
    else if ((lead.dealValue || 0) >= 50000) score += 15;
    if (lead.email) score += 10;
    if (lead.phone) score += 5;
    if ((lead.notes || '').length > 30) score += 8;
    score = Math.min(98, Math.max(10, score));
    const priority = score >= 80 ? 'HIGH' : score >= 55 ? 'MEDIUM' : 'LOW';
    return {
      score,
      priority,
      rationale: 'Local fallback score computed from deal value, contact completeness, and qualification notes.',
      nextSteps: ['Confirm stakeholder meeting', 'Draft initial follow-up in Approval Queue'],
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function categorizeLead(lead) {
  try {
    return await postAI('/ai/categorize-lead', lead);
  } catch {
    const tier = (lead.dealValue || 0) >= 150000 ? 'Enterprise' : 'Growth';
    const industry = lead.industry || 'Technology';
    return {
      category: `${tier} ${industry}`,
      industryFit: `${industry} Operations`,
      tags: [tier, industry, lead.source || 'Manual'],
      summary: `${lead.company} (${lead.name}) categorized as ${tier} ${industry}.`,
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function detectDuplicates(candidates, existing) {
  try {
    return await postAI('/ai/detect-duplicates', { candidates, existing });
  } catch {
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const matches = [];
    for (const cand of candidates) {
      const ce = (cand.email || '').trim().toLowerCase();
      const cc = norm(cand.company);
      const cp = String(cand.phone || '').replace(/\D/g, '');
      for (const ex of existing) {
        if (ce && ex.email && ce === ex.email.trim().toLowerCase()) {
          matches.push({ rowIndex: cand.rowIndex, matchedLeadId: ex.id, matchedLeadCode: ex.code, matchedCompany: ex.company, reason: `Exact email match (${ce})`, confidence: 0.99 });
          break;
        }
        if (cp && cp.length >= 7 && ex.phone && ex.phone.replace(/\D/g, '') === cp) {
          matches.push({ rowIndex: cand.rowIndex, matchedLeadId: ex.id, matchedLeadCode: ex.code, matchedCompany: ex.company, reason: 'Exact phone match', confidence: 0.95 });
          break;
        }
        if (cc && cc.length >= 4 && norm(ex.company) === cc) {
          matches.push({ rowIndex: cand.rowIndex, matchedLeadId: ex.id, matchedLeadCode: ex.code, matchedCompany: ex.company, reason: `Company name match (${ex.company})`, confidence: 0.88 });
          break;
        }
      }
    }
    return { matches, modelUsed: 'local-entity-matcher', mode: 'demo-fallback', isFallback: false };
  }
}

async function generateFollowUp(payload) {
  try {
    return await postAI('/ai/generate-followup', payload);
  } catch {
    const first = (payload.lead.name || 'there').split(' ')[0];
    return {
      subject: `Follow-up: ${payload.lead.company} & OrbitOps AI`,
      messageDraft: `Hi ${first},\n\nFollowing up regarding ${payload.lead.company} and ${payload.taskTitle || 'next steps'}. Let us know your availability for a brief check-in this week.\n\nBest regards,\nOrbitOps Operations`,
      channel: payload.channel || 'Email',
      tone: 'Professional',
      rationale: 'Local fallback template generated while AI service is unreachable.',
      recommendedDaysFromNow: 2,
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function recommendFollowUp(lead) {
  try {
    return await postAI('/ai/recommend-followup', lead);
  } catch {
    const days = ['QUALIFIED', 'INTERESTED'].includes(lead.status) ? 1 : 3;
    return {
      recommendedDaysFromNow: days,
      priority: lead.priority || 'MEDIUM',
      channel: 'Email',
      suggestedTask: `Follow up with ${lead.name} (${lead.company})`,
      rationale: `Fallback ${days}-day cadence based on ${lead.status} status.`,
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function classifyQuery(payload) {
  try {
    return await postAI('/ai/classify-query', payload);
  } catch {
    const text = `${payload.subject} ${payload.message}`.toLowerCase();
    let category = 'GENERAL';
    if (/refund|cancel/.test(text)) category = 'REFUND';
    else if (/pay|invoice|bill|charge/.test(text)) category = 'PAYMENT';
    else if (/deliver|ship|track/.test(text)) category = 'DELIVERY';
    else if (/order|purchase/.test(text)) category = 'ORDER';
    else if (/api|webhook|error|bug|429|kms|ssl/.test(text)) category = 'TECHNICAL';
    else if (/login|account|password|retention/.test(text)) category = 'ACCOUNT';
    else if (/product|feature|pricing/.test(text)) category = 'PRODUCT';
    const urgent = /urgent|asap|broken|down|failed|429/.test(text);
    return {
      category,
      priority: urgent ? 'HIGH' : 'MEDIUM',
      urgencyScore: urgent ? 84 : 52,
      sentiment: urgent ? 'Urgent' : 'Neutral',
      nextAction: `Route to ${category} queue and draft response for approval.`,
      rationale: 'Local fallback classification.',
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function generateQueryResponse(payload) {
  try {
    return await postAI('/ai/generate-response', payload);
  } catch {
    const first = (payload.customerName || 'Customer').split(' ')[0];
    return {
      responseDraft: `Hi ${first},\n\nThank you for contacting us regarding "${payload.subject}". Our ${String(payload.category || 'GENERAL').toLowerCase()} team is reviewing your request and will share an update shortly.\n\nBest regards,\nOrbitOps Operations`,
      nextAction: 'Review draft in Approval Queue before sending.',
      tone: 'Empathetic',
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function summarizeReport(period, metrics) {
  try {
    return await postAI('/ai/summarize-report', { period, metrics });
  } catch {
    return {
      executiveSummary: `${period} report: ${metrics.totalLeads} total leads (${metrics.conversionRate}% conversion), ${metrics.overdueFollowUps} overdue follow-ups, ${metrics.pendingApprovals} pending approvals.`,
      highlights: [
        `${metrics.convertedLeads} converted leads out of ${metrics.totalLeads}`,
        `${metrics.resolvedQueries} of ${metrics.totalQueries} queries resolved`,
      ],
      risks: [
        metrics.overdueFollowUps > 0 ? `${metrics.overdueFollowUps} overdue follow-ups need action` : 'No overdue follow-ups',
      ],
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

async function generateInsights(period, metrics) {
  try {
    return await postAI('/ai/generate-insights', { period, metrics });
  } catch {
    return {
      headline: 'Live Operations Telemetry Snapshot',
      summary: `Database shows ${metrics.totalLeads} leads, ${metrics.conversionRate}% conversion rate, ${metrics.overdueFollowUps} overdue follow-ups, and ${metrics.pendingApprovals} pending approvals.`,
      trends: [`Conversion rate at ${metrics.conversionRate}%`],
      operationalIssues: [metrics.overdueFollowUps > 0 ? `${metrics.overdueFollowUps} overdue follow-ups` : 'Follow-ups on track'],
      missedOpportunities: [metrics.pendingApprovals > 0 ? `${metrics.pendingApprovals} AI actions awaiting approval` : 'Approval Queue clear'],
      recommendations: [
        { title: 'Review Pending Approvals', impact: 'Unblocks AI-assisted communications', actionType: 'APPROVAL' },
      ],
      modelUsed: 'local-backend-fallback',
      mode: 'demo-fallback',
      isFallback: true,
      notice: FALLBACK_NOTICE,
    };
  }
}

module.exports = {
  getAIStatus,
  scoreLead,
  categorizeLead,
  detectDuplicates,
  generateFollowUp,
  recommendFollowUp,
  classifyQuery,
  generateQueryResponse,
  summarizeReport,
  generateInsights,
};
