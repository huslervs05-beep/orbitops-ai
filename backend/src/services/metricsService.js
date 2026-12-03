const prisma = require('../config/prisma');

async function computeOperationalMetrics(userId, { startDate = null, endDate = null } = {}) {
  const dateFilter = {};
  if (startDate) dateFilter.gte = startDate;
  if (endDate) dateFilter.lte = endDate;
  const hasDate = startDate || endDate;

  const leadWhere = { ownerId: userId, ...(hasDate ? { createdAt: dateFilter } : {}) };
  const fuWhere = { userId, ...(hasDate ? { createdAt: dateFilter } : {}) };
  const queryWhere = { createdById: userId, ...(hasDate ? { createdAt: dateFilter } : {}) };
  const approvalWhere = { createdById: userId, ...(hasDate ? { createdAt: dateFilter } : {}) };

  const [leads, followUps, queries, approvals] = await Promise.all([
    prisma.lead.findMany({ where: leadWhere }),
    prisma.followUp.findMany({ where: fuWhere }),
    prisma.customerQuery.findMany({ where: queryWhere }),
    prisma.approval.findMany({ where: approvalWhere }),
  ]);

  const now = new Date();
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.status === 'NEW').length;
  const contactedLeads = leads.filter((l) => l.status === 'CONTACTED').length;
  const interestedLeads = leads.filter((l) => l.status === 'INTERESTED').length;
  const qualifiedLeads = leads.filter((l) => l.status === 'QUALIFIED').length;
  const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
  const lostLeads = leads.filter((l) => l.status === 'LOST').length;
  const conversionRate = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;
  const totalPipelineValue = leads.reduce((sum, l) => sum + (l.dealValue || 0), 0);

  const pendingFollowUps = followUps.filter((f) => f.status === 'PENDING').length;
  const completedFollowUps = followUps.filter((f) => f.status === 'COMPLETED').length;
  const overdueFollowUps = followUps.filter(
    (f) => f.status === 'PENDING' && new Date(f.dueDate) < now
  ).length;

  const totalQueries = queries.length;
  const resolvedQueries = queries.filter((q) => q.status === 'RESOLVED').length;
  const highPriorityQueries = queries.filter(
    (q) => q.priority === 'HIGH' && q.status !== 'RESOLVED'
  ).length;

  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING').length;
  const approvedCount = approvals.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = approvals.filter((a) => a.status === 'REJECTED').length;

  return {
    totalLeads,
    newLeads,
    contactedLeads,
    interestedLeads,
    qualifiedLeads,
    convertedLeads,
    lostLeads,
    conversionRate,
    totalPipelineValue,
    pendingFollowUps,
    completedFollowUps,
    overdueFollowUps,
    totalQueries,
    resolvedQueries,
    highPriorityQueries,
    pendingApprovals,
    approvedCount,
    rejectedCount,
  };
}

module.exports = { computeOperationalMetrics };
