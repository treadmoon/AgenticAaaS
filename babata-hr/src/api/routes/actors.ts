// Actors Router - BabataHR
// REST API routes for Actor management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ActorService } from '../../services/actor.service.js';
import { authenticate } from '../middleware/auth.js';

const actorIdParams = {
  type: 'object' as const,
  required: ['actorId'] as string[],
  properties: {
    actorId: { type: 'string', format: 'uuid' }
  }
};

export async function actorsRouter(app: FastifyInstance): Promise<void> {
  const actorService = new ActorService(app.ctx.prisma);

  app.get('/', {
    schema: {
      tags: ['actors'],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          status: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { page, limit, status } = request.query as {
      page?: number;
      limit?: number;
      status?: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED';
    };

    const result = await actorService.list({ page, limit, status });

    return reply.send({
      data: result.actors,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit
      }
    });
  });

  app.get('/:actorId', {
    schema: { tags: ['actors'], params: actorIdParams }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const actor = await actorService.getByIdWithPosition(actorId);

    return reply.send({ data: actor });
  });

  app.post('/', {
    schema: {
      tags: ['actors'],
      body: {
        type: 'object',
        required: ['name', 'email'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          email: { type: 'string', format: 'email' },
          skillTags: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: ['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED'] }
        }
      }
    }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const actor = await actorService.create(request.body as any);

    return reply.status(201).send({ data: actor });
  });

  app.patch('/:actorId', {
    schema: {
      tags: ['actors'],
      params: actorIdParams,
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          email: { type: 'string', format: 'email' },
          skillTags: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: ['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED'] }
        }
      }
    }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { actorId } = request.params as any;
    const actor = await actorService.update(actorId, request.body as any);

    return reply.send({ data: actor });
  });

  app.delete('/:actorId', {
    schema: { tags: ['actors'], params: actorIdParams }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { actorId } = request.params;
    await actorService.delete(actorId);

    return reply.status(204).send();
  });

  app.post('/:actorId/position/:positionId', {
    schema: {
      tags: ['actors'],
      params: {
        type: 'object',
        required: ['actorId', 'positionId'],
        properties: {
          actorId: { type: 'string', format: 'uuid' },
          positionId: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string; positionId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { actorId, positionId } = request.params;
    const actor = await actorService.assignToPosition(actorId, positionId);

    return reply.send({ data: actor });
  });

  app.delete('/:actorId/position', {
    schema: { tags: ['actors'], params: actorIdParams }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { actorId } = request.params;
    const actor = await actorService.removeFromPosition(actorId);

    return reply.send({ data: actor });
  });

  app.patch('/:actorId/status', {
    schema: {
      tags: ['actors'],
      params: actorIdParams,
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string }; Body: { status: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED' } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { actorId } = request.params;
    const { status } = request.body;
    const actor = await actorService.updateStatus(actorId, status);

    return reply.send({ data: actor });
  });
}
