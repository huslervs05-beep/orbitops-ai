const { PrismaClient } = require('@prisma/client');

const datasourceUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__orbitopsPrisma ||
  new PrismaClient(
    datasourceUrl
      ? {
          datasources: {
            db: { url: datasourceUrl },
          },
        }
      : undefined
  );

globalForPrisma.__orbitopsPrisma = prisma;

module.exports = prisma;
