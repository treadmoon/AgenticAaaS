// Actors Router - BabataHR
// REST API routes for Actor management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ActorService } from '../../services/actor.service.js';
import {
  CreateActorSchema,
  UpdateActorSchema,
  ActorIdSchema,
  PaginationSchema,
  ActorStatusSchema
} from '../../lib/validation.js';

export async function actorsRouter(app: FastifyInstance): Promise<void> {
  const actorService = new ActorService(app.ctx.prisma);

  app.get('/', {
    schema: {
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
    schema: {
      params: ActorIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const actor = await actorService.getByIdWithPosition(actorId);

    return reply.send({ data: actor });
  });

  app.post('/', {
    schema: {
      body: CreateActorSchema
    }
  }, async (request: FastifyRequest<{ Body: { name: string; email: string; skillTags?: string[]; status?: string } }>, reply: FastifyReply) => {
    const actor = await actorService.create(request.body);

    return reply.status(201).send({ data: actor });
  });

  app.patch('/:actorId', {
    schema: {
      params: ActorIdSchema,
      body: UpdateActorSchema
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string }; Body: { name?: string; email?: string; skillTags?: string[]; status?: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const actor = await actorService.update(actorId, request.body);

    return reply.send({ data: actor });
  });

  app.delete('/:actorId', {
    schema: {
      params: ActorIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    await actorService.delete(actorId);

    return reply.status(204).send();
  });

  app.post('/:actorId/position/:positionId', {
    schema: {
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
    const { actorId, positionId } = request.params;
    const actor = await actorService.assignToPosition(actorId, positionId);

    return reply.send({ data: actor });
  });

  app.delete('/:actorId/position', {
    schema: {
      params: ActorIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const actor = await actorService.removeFromPosition(actorId);

    return reply.send({ data: actor });
  });

  app.patch('/:actorId/status', {
    schema: {
      params: ActorIdSchema,
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string }; Body: { status: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED' } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const { status } = request.body;
    const actor = await actorService.updateStatus(actorId, status);

    return reply.send({ data: actor });
  });
}
