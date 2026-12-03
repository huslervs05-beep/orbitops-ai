const cron = require('node-cron');
const prisma = require('../config/prisma');

async function scanOverdueFollowUps() {
  try {
    const now = new Date();
    const overdue = await prisma.followUp.findMany({
      where: {
        status: 'PENDING',
        dueDate: { lt: now },
      },
      include: { lead: { select: { company: true } } },
    });

    for (const fu of overdue) {
      const marker = `Overdue Follow-up: ${fu.code}`;
      const alreadyNotified = await prisma.notification.findFirst({
        where: {
          userId: fu.userId,
          title: marker,
          createdAt: { gte: new Date(now.getTime() - 12 * 3600000) },
        },
      });
      if (!alreadyNotified) {
        await prisma.notification.create({
          data: {
            userId: fu.userId,
            title: marker,
            message: `${fu.title} for ${fu.lead?.company || 'lead'} is past due.`,
            type: 'FOLLOWUP',
            link: '/app/follow-ups',
          },
        });
      }
    }
  } catch (err) {
    console.error('[Scheduler] Overdue follow-up scan failed:', err.message);
  }
}

function startScheduler() {
  // Run every 15 minutes
  const task = cron.schedule('*/15 * * * *', scanOverdueFollowUps);
  return task;
}

module.exports = { startScheduler, scanOverdueFollowUps };
