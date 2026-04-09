// Nodes Router - BabataHR
// REST API routes for Node (organizational unit) management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { NodeService } from '../../services/node.service.js';
import {
  CreateNodeSchema,
  UpdateNodeSchema,
  NodeIdSchema,
  PaginationSchema,
  NodeTypeSchema
} from '../../lib/validation.js';

export async function nodesRouter(app: FastifyInstance): Promise<void> {
  const nodeService = new NodeService(app.ctx.prisma);

  app.get('/', {
    schema: {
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

  app.get('/roots', async (_request: FastifyRequest, reply: FastifyReply) => {
    const nodes = await nodeService.getRootNodes();

    return reply.send({ data: nodes });
  });

  app.get('/:nodeId', {
    schema: {
      params: NodeIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const node = await nodeService.getByIdWithRelations(nodeId);

    return reply.send({ data: node });
  });

  app.get('/:nodeId/children', {
    schema: {
      params: NodeIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const children = await nodeService.getChildren(nodeId);

    return reply.send({ data: children });
  });

  app.get('/:nodeId/budget', {
    schema: {
      params: NodeIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const budget = await nodeService.getBudgetBucket(nodeId);

    return reply.send({ data: budget });
  });

  app.get('/:nodeId/hc', {
    schema: {
      params: NodeIdSchema
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const hc = await nodeService.getHCBucket(nodeId);

    return reply.send({ data: hc });
  });

  app.post('/', {
    schema: {
      body: CreateNodeSchema
    }
  }, async (request: FastifyRequest<{ Body: { name: string; type: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM'; budgetLimit: number; hcQuota: number; parentId?: string | null; managerId?: string | null } }>, reply: FastifyReply) => {
    const node = await nodeService.create(request.body);

    return reply.status(201).send({ data: node });
  });

  app.patch('/:nodeId', {
    schema: {
      params: NodeIdSchema,
      body: UpdateNodeSchema
    }
  }, async (request: FastifyRequest<{ Params: { nodeId: string }; Body: { name?: string; budgetLimit?: number; hcQuota?: number; managerId?: string | null } }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const node = await nodeService.update(nodeId, request.body);

    return reply.send({ data: node });
  });
}
