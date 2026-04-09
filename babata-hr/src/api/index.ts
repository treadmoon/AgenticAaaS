// Fastify API Entry Point - BabataHR
// Main API server setup and plugin registration

import Fastify, { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { actorsRouter } from './routes/actors.js';
import { positionsRouter } from './routes/positions.js';
import { nodesRouter } from './routes/nodes.js';
import { intentsRouter } from './routes/intents.js';
import { snapshotsRouter } from './routes/snapshots.js';
import { errorHandler } from './middleware/error.js';

export interface AppContext {
  prisma: PrismaClient;
}

export async function buildApp(): Promise<FastifyInstance> {
  const prisma = new PrismaClient();

  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info'
    }
  });

  app.decorate('ctx', { prisma } as AppContext);

  app.setErrorHandler(errorHandler);

  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  await app.register(actorsRouter, { prefix: '/api/actors' });
  await app.register(positionsRouter, { prefix: '/api/positions' });
  await app.register(nodesRouter, { prefix: '/api/nodes' });
  await app.register(intentsRouter, { prefix: '/api/intents' });
  await app.register(snapshotsRouter, { prefix: '/api/snapshots' });

  return app;
}

export async function startServer(): Promise<void> {
  const app = await buildApp();

  const host = process.env.HOST ?? '0.0.0.0';
  const port = parseInt(process.env.PORT ?? '3000', 10);

  try {
    await app.listen({ host, port });
    app.log.info(`BabataHR API server listening on ${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    ctx: AppContext;
  }
}
