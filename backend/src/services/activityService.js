const prisma = require('../config/prisma');

async function logActivity({
  userId,
  actionType,
  category,
  description,
  entityType = null,
  entityId = null,
  entityLabel = null,
  leadId = null,
  queryId = null,
  metadata = null,
}) {
  return prisma.activityLog.create({
    data: {
      userId,
      actionType,
      category,
      description,
      entityType,
      entityId,
      entityLabel,
      leadId,
      queryId,
      metadata: metadata || undefined,
    },
  });
}

async function createNotification({ userId, title, message, type = 'INFO', link = null }) {
  return prisma.notification.create({
    data: { userId, title, message, type, link },
  });
}

module.exports = { logActivity, createNotification };
