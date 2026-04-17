// Fastify API Entry Point - BabataHR
// Main API server setup and plugin registration

import Fastify, { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import scalar from '@scalar/fastify-api-reference';
import fastifyJwt from '@fastify/jwt';
import { PrismaClient } from '@prisma/client';
import { actorsRouter } from './routes/actors.js';
import { positionsRouter } from './routes/positions.js';
import { nodesRouter } from './routes/nodes.js';
import { intentsRouter } from './routes/intents.js';
import { snapshotsRouter } from './routes/snapshots.js';
import { authRouter } from './routes/auth.js';
import { chatRouter } from './routes/chat.js';
import { chatHistoryRouter } from './routes/chat-history.js';
import { notificationsRouter } from './routes/notifications.js';
import { feedbackRouter } from './routes/feedback.js';
import { adminRouter } from './routes/admin.js';
import { approvalsRouter } from './routes/approvals.js';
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

  // JWT Authentication
  await app.register(fastifyJwt, {
    secret: process.env.JWT_SECRET ?? 'babata-hr-dev-secret'
  });

  // Swagger OpenAPI documentation
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'BabataHR API',
        description: 'Agentic Organization Management System - Event-sourced HR platform with Intent-driven architecture',
        version: '1.0.0'
      },
      servers: [
        { url: 'http://localhost:3069', description: 'Development' }
      ],
      tags: [
        { name: 'auth', description: 'Authentication' },
        { name: 'chat', description: 'AI Chat interface' },
        { name: 'chat-history', description: 'Chat history management' },
        { name: 'notifications', description: 'User notifications' },
        { name: 'feedback', description: 'AI feedback' },
        { name: 'actors', description: 'Actor/Employee management' },
        { name: 'positions', description: 'Position/Role management' },
        { name: 'nodes', description: 'Organization node management' },
        { name: 'intents', description: 'Intent (change request) management' },
        { name: 'snapshots', description: 'Time-travel queries and snapshots' }
      ]
    }
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true
    }
  });

  await app.register(scalar, {
    routePrefix: '/scalar',
    configuration: {
      title: 'BabataHR API',
      theme: 'purple'
    }
  });

  app.setErrorHandler(errorHandler);

  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  await app.register(authRouter, { prefix: '/api/auth' });
  await app.register(chatRouter, { prefix: '/api/chat' });
  await app.register(chatHistoryRouter, { prefix: '/api/chat-history' });
  await app.register(notificationsRouter, { prefix: '/api/notifications' });
  await app.register(feedbackRouter, { prefix: '/api/feedback' });
  await app.register(actorsRouter, { prefix: '/api/actors' });
  await app.register(positionsRouter, { prefix: '/api/positions' });
  await app.register(nodesRouter, { prefix: '/api/nodes' });
  await app.register(intentsRouter, { prefix: '/api/intents' });
  await app.register(snapshotsRouter, { prefix: '/api/snapshots' });
  await app.register(adminRouter, { prefix: '/api/admin' });
  await app.register(approvalsRouter, { prefix: '/api/approvals' });

  return app;
}

export async function startServer(): Promise<void> {
  const app = await buildApp();

  const host = process.env.HOST ?? '0.0.0.0';
  const port = parseInt(process.env.PORT ?? '3069', 10);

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

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      id: string;
      email: string;
      name: string;
      role: 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';
      permissions: string[];
    };
    user: {
      id: string;
      email: string;
      name: string;
      role: 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';
      permissions: string[];
    };
  }
}

// Start server when this file is run directly
startServer();
