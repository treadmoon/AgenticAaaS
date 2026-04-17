// Intents Router - BabataHR
// REST API routes for Intent management and execution

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { IntentService } from '../../services/intent.service.js';
import { ZeroOrphanPolicy } from '../../policies/zero-orphan.policy.js';
import { BudgetPolicy } from '../../policies/budget.policy.js';
import { CycleDetectionPolicy } from '../../policies/cycle-detection.policy.js';
import { authenticate } from '../middleware/auth.js';

const intentIdParams = {
  type: 'object' as const,
  required: ['intentId'] as string[],
  properties: {
    intentId: { type: 'string', format: 'uuid' }
  }
};

export async function intentsRouter(app: FastifyInstance): Promise<void> {
  const intentService = new IntentService(app.ctx.prisma);

  app.get('/', {
    schema: {
      tags: ['intents'],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          actorId: { type: 'string', format: 'uuid' },
          status: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'CANCELLED'] },
          type: { type: 'string', enum: ['ASSIGN', 'TRANSFER', 'TERMINATE', 'UPDATE_COMP'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { page?: number; limit?: number; actorId?: string; status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'CANCELLED'; type?: 'ASSIGN' | 'TRANSFER' | 'TERMINATE' | 'UPDATE_COMP' } }>, reply: FastifyReply) => {
    const { page, limit, actorId, status, type } = request.query;
    const result = await intentService.list({ page, limit, actorId, status, type });

    return reply.send({
      data: result.intents,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit
      }
    });
  });

  app.get('/:intentId', {
    schema: { tags: ['intents'], params: intentIdParams }
  }, async (request: FastifyRequest<{ Params: { intentId: string } }>, reply: FastifyReply) => {
    const { intentId } = request.params;
    const intent = await intentService.getByIdWithDetails(intentId);

    return reply.send({ data: intent });
  });

  app.post('/', {
    schema: {
      tags: ['intents'],
      body: {
        type: 'object',
        required: ['type', 'actorId', 'createdById'],
        properties: {
          type: { type: 'string', enum: ['ASSIGN', 'TRANSFER', 'TERMINATE', 'UPDATE_COMP'] },
          actorId: { type: 'string', format: 'uuid' },
          positionId: { type: 'string', format: 'uuid', nullable: true },
          compPackageId: { type: 'string', format: 'uuid', nullable: true },
          reason: { type: 'string', maxLength: 500 },
          exitType: { type: 'string', enum: ['voluntary', 'involuntary', 'retirement'] },
          proxyId: { type: 'string', format: 'uuid', nullable: true },
          createdById: { type: 'string', format: 'uuid' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: { type: 'ASSIGN' | 'TRANSFER' | 'TERMINATE' | 'UPDATE_COMP'; actorId: string; positionId?: string | null; compPackageId?: string | null; reason?: string; exitType?: 'voluntary' | 'involuntary' | 'retirement'; proxyId?: string | null; createdById: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { type, actorId, positionId, compPackageId, reason, createdById } = request.body;

    const intent = await intentService.create({
      type,
      actorId,
      positionId,
      compPackageId,
      reason,
      createdById
    });

    const policyResults = [];

    if (type === 'TERMINATE') {
      const zeroOrphanPolicy = (app as any).zeroOrphanPolicy ?? new ZeroOrphanPolicy(app.ctx.prisma);
      const orphanResult = await zeroOrphanPolicy.evaluateTermination(actorId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, orphanResult);
      policyResults.push(orphanResult);

      if (orphanResult.blocked) {
        return reply.status(409).send({
          error: {
            code: 'POLICY_BLOCKED',
            message: orphanResult.reason,
            details: {
              policy: orphanResult.policy,
              blocked: orphanResult.blocked,
              ...orphanResult.details
            }
          }
        });
      }
    }

    if ((type === 'ASSIGN' || type === 'UPDATE_COMP') && compPackageId && positionId) {
      const budgetPolicy = (app as any).budgetPolicy ?? new BudgetPolicy(app.ctx.prisma);
      const budgetResult = await budgetPolicy.evaluateCompPackageLink(positionId, compPackageId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, budgetResult);
      policyResults.push(budgetResult);

      if (budgetResult.blocked) {
        return reply.status(409).send({
          error: {
            code: 'POLICY_BLOCKED',
            message: budgetResult.reason,
            details: {
              policy: budgetResult.policy,
              blocked: budgetResult.blocked,
              ...budgetResult.details
            }
          }
        });
      }
    }

    if (type === 'TRANSFER' && positionId) {
      const cycleDetectionPolicy = (app as any).cycleDetectionPolicy ?? new CycleDetectionPolicy(app.ctx.prisma);
      const cycleResult = await cycleDetectionPolicy.evaluateReportsToChange(positionId, positionId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, cycleResult);
      policyResults.push(cycleResult);

      if (cycleResult.blocked) {
        return reply.status(409).send({
          error: {
            code: 'POLICY_BLOCKED',
            message: cycleResult.reason,
            details: {
              policy: cycleResult.policy,
              blocked: cycleResult.blocked,
              ...cycleResult.details
            }
          }
        });
      }
    }

    return reply.status(201).send({
      data: intent,
      policies: policyResults
    });
  });

  app.post('/:intentId/approve', {
    schema: { tags: ['intents'], params: intentIdParams }
  }, async (request: FastifyRequest<{ Params: { intentId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { intentId } = request.params;
    const intent = await intentService.approve(intentId);

    return reply.send({ data: intent });
  });

  app.post('/:intentId/reject', {
    schema: { tags: ['intents'], params: intentIdParams }
  }, async (request: FastifyRequest<{ Params: { intentId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { intentId } = request.params;
    const intent = await intentService.reject(intentId);

    return reply.send({ data: intent });
  });

  app.post('/:intentId/cancel', {
    schema: { tags: ['intents'], params: intentIdParams }
  }, async (request: FastifyRequest<{ Params: { intentId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { intentId } = request.params;
    const intent = await intentService.cancel(intentId);

    return reply.send({ data: intent });
  });

  app.post('/:intentId/execute', {
    schema: { tags: ['intents'], params: intentIdParams }
  }, async (request: FastifyRequest<{ Params: { intentId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { intentId } = request.params;

    try {
      const intent = await intentService.execute(intentId);
      return reply.send({ data: intent });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error) {
        const err = error as { code: string; statusCode?: number; message: string };
        return reply.status(err.statusCode ?? 500).send({
          error: {
            code: err.code,
            message: err.message
          }
        });
      }
      throw error;
    }
  });

  app.patch('/:intentId/status', {
    schema: {
      tags: ['intents'],
      params: intentIdParams,
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['APPROVED', 'REJECTED', 'CANCELLED'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { intentId: string }; Body: { status: 'APPROVED' | 'REJECTED' | 'CANCELLED' } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { intentId } = request.params;
    const { status } = request.body;

    const intent = await intentService.updateStatus(intentId, status);

    return reply.send({ data: intent });
  });
}
