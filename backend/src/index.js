const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { startScheduler } = require('./services/scheduler');

async function start() {
  try {
    await prisma.$connect();
    console.log('Connected to PostgreSQL via Prisma');
    const cronTask = startScheduler();

    const server = app.listen(env.port, () => {
      console.log(`OrbitOps AI Backend listening on http://localhost:${env.port}`);
    });

    const shutdown = async () => {
      cronTask.stop();
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start backend:', err);
    process.exit(1);
  }
}

start();
