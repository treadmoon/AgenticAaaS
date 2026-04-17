// Nodes Router - BabataHR
// REST API routes for Node (organizational unit) management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { NodeService } from '../../services/node.service.js';
import { authenticate } from '../middleware/auth.js';

const nodeIdParams = {
  type: 'object' as const,
  required: ['nodeId'] as string[],
  properties: {
    nodeId: { type: 'string', format: 'uuid' }
  }
};

export async function nodesRouter(app: FastifyInstance): Promise<void> {
  const nodeService = new NodeService(app.ctx.prisma);

  app.get('/', {
    schema: {
      tags: ['nodes'],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          type: { type: 'string', enum: ['COMPANY', 'DIVISION', 'DEPARTMENT', 'TEAM'] },
          parentId: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { page?: number; limit?: number; type?: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM'; parentId?: string } }>, reply: FastifyReply) => {
    const { page, limit, type, parentId } = request.query;
    const result = await nodeService.list({ page, limit, type, parentId });

    return reply.send({
      data: result.nodes,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit
      }
    });
  });

  app.get('/roots', {
    schema: { tags: ['nodes'] }
  }, async (_request: FastifyRequest, reply: FastifyReply) => {
    const nodes = await nodeService.getRootNodes();

    return reply.send({ data: nodes });
  });

  app.get('/:nodeId', {
    schema: { tags: ['nodes'], params: nodeIdParams }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const node = await nodeService.getByIdWithRelations(nodeId);

    return reply.send({ data: node });
  });

  app.get('/:nodeId/children', {
    schema: { tags: ['nodes'], params: nodeIdParams }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const children = await nodeService.getChildren(nodeId);

    return reply.send({ data: children });
  });

  app.get('/:nodeId/budget', {
    schema: { tags: ['nodes'], params: nodeIdParams }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const budget = await nodeService.getBudgetBucket(nodeId);

    return reply.send({ data: budget });
  });

  app.get('/:nodeId/hc', {
    schema: { tags: ['nodes'], params: nodeIdParams }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const hc = await nodeService.getHCBucket(nodeId);

    return reply.send({ data: hc });
  });

  app.post('/', {
    schema: {
      tags: ['nodes'],
      body: {
        type: 'object',
        required: ['name', 'type', 'budgetLimit', 'hcQuota'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          type: { type: 'string', enum: ['COMPANY', 'DIVISION', 'DEPARTMENT', 'TEAM'] },
          parentId: { type: 'string', format: 'uuid', nullable: true },
          budgetLimit: { type: 'number', minimum: 0 },
          hcQuota: { type: 'number', minimum: 0, multipleOf: 1 },
          managerId: { type: 'string', format: 'uuid', nullable: true }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: { name: string; type: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM'; budgetLimit: number; hcQuota: number; parentId?: string | null; managerId?: string | null } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const node = await nodeService.create(request.body);

    return reply.status(201).send({ data: node });
  });

  app.patch('/:nodeId', {
    schema: {
      tags: ['nodes'],
      params: nodeIdParams,
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          budgetLimit: { type: 'number', minimum: 0 },
          hcQuota: { type: 'number', minimum: 0, multipleOf: 1 },
          managerId: { type: 'string', format: 'uuid', nullable: true }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string }; Body: { name?: string; budgetLimit?: number; hcQuota?: number; managerId?: string | null } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { nodeId } = request.params;
    const node = await nodeService.update(nodeId, request.body);

    return reply.send({ data: node });
  });
}
