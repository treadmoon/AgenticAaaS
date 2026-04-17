// Positions Router - BabataHR
// REST API routes for Position management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PositionService } from '../../services/position.service.js';
import { authenticate } from '../middleware/auth.js';

export async function positionsRouter(app: FastifyInstance): Promise<void> {
  const positionService = new PositionService(app.ctx.prisma);

  app.get('/', {
    schema: {
      tags: ['positions'],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          nodeId: { type: 'string', format: 'uuid' },
          status: { type: 'string', enum: ['VACANT', 'OCCUPIED', 'ARCHIVED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { page?: number; limit?: number; nodeId?: string; status?: 'VACANT' | 'OCCUPIED' | 'ARCHIVED' } }>, reply: FastifyReply) => {
    const { page, limit, nodeId, status } = request.query;
    const result = await positionService.list({ page, limit, nodeId, status });

    return reply.send({
      data: result.positions,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit
      }
    });
  });

  app.get('/:positionId', {
    schema: {
      tags: ['positions'],
      params: {
        type: 'object',
        required: ['positionId'],
        properties: {
          positionId: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { positionId: string } }>, reply: FastifyReply) => {
    const { positionId } = request.params;
    const position = await positionService.getByIdWithDetails(positionId);

    return reply.send({ data: position });
  });

  app.get('/:positionId/chain', {
    schema: {
      tags: ['positions'],
      params: {
        type: 'object',
        required: ['positionId'],
        properties: {
          positionId: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { positionId: string } }>, reply: FastifyReply) => {
    const { positionId } = request.params;
    const chain = await positionService.getReportsChain(positionId);

    return reply.send({ data: chain });
  });

  app.post('/', {
    schema: {
      tags: ['positions'],
      body: {
        type: 'object',
        required: ['title', 'nodeId'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 255 },
          nodeId: { type: 'string', format: 'uuid' },
          reportsToId: { type: 'string', format: 'uuid', nullable: true },
          proxyId: { type: 'string', format: 'uuid', nullable: true },
          compPackageId: { type: 'string', format: 'uuid', nullable: true },
          status: { type: 'string', enum: ['VACANT', 'OCCUPIED', 'ARCHIVED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: { title: string; nodeId: string; reportsToId?: string | null; proxyId?: string | null; compPackageId?: string | null; status?: 'VACANT' | 'OCCUPIED' | 'ARCHIVED' } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const position = await positionService.create(request.body);

    return reply.status(201).send({ data: position });
  });

  app.patch('/:positionId', {
    schema: {
      tags: ['positions'],
      params: {
        type: 'object',
        required: ['positionId'],
        properties: {
          positionId: { type: 'string', format: 'uuid' }
        }
      },
      body: {
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 255 },
          reportsToId: { type: 'string', format: 'uuid', nullable: true },
          proxyId: { type: 'string', format: 'uuid', nullable: true },
          status: { type: 'string', enum: ['VACANT', 'OCCUPIED', 'ARCHIVED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { positionId: string }; Body: { title?: string; reportsToId?: string | null; proxyId?: string | null; status?: 'VACANT' | 'OCCUPIED' | 'ARCHIVED' } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { positionId } = request.params;
    const position = await positionService.update(positionId, request.body);

    return reply.send({ data: position });
  });

  app.post('/:positionId/comp-package/:compPackageId', {
    schema: {
      tags: ['positions'],
      params: {
        type: 'object',
        required: ['positionId', 'compPackageId'],
        properties: {
          positionId: { type: 'string', format: 'uuid' },
          compPackageId: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { positionId: string; compPackageId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { positionId, compPackageId } = request.params;
    const position = await positionService.linkCompPackage(positionId, compPackageId);

    return reply.send({ data: position });
  });
}
