// T052 API Contract Tests - BabataHR
// Contract tests based on api.md specification
// Tests verify API responses match the documented contract

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { actorsRouter } from '../../../src/api/routes/actors.js';
import { intentsRouter } from '../../../src/api/routes/intents.js';
import { snapshotsRouter } from '../../../src/api/routes/snapshots.js';
import { positionsRouter } from '../../../src/api/routes/positions.js';
import { nodesRouter } from '../../../src/api/routes/nodes.js';
import {
  createMockPrisma,
  createMockActor,
  createMockPosition,
  createMockNode,
  createMockIntent,
  createMockCompPackage,
  createMockSnapshot
} from '../integration/helpers.js';

// ============================================================================
// Contract Fixtures
// ============================================================================

// Error Response Contract
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

// Success Response Wrapper Contract
interface SuccessResponse<T> {
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
  };
  policies?: Array<{
    policy: string;
    passed: boolean;
    blocked: boolean;
    reason: string;
    details?: Record<string, unknown>;
  }>;
}

// ============================================================================
// Test App Builders
// ============================================================================

async function buildActorsTestApp(mockPrisma: MockPrisma) {
  const Fastify = (await import('fastify')).default;
  const { errorHandler } = await import('../../../src/api/middleware/error.js');

  const app = Fastify({ logger: false });
  app.decorate('ctx', { prisma: mockPrisma } as any);
  app.setErrorHandler(errorHandler);
  await app.register(actorsRouter, { prefix: '/api/actors' });
  return app;
}

async function buildPositionsTestApp(mockPrisma: MockPrisma) {
  const Fastify = (await import('fastify')).default;
  const { errorHandler } = await import('../../../src/api/middleware/error.js');

  const app = Fastify({ logger: false });
  app.decorate('ctx', { prisma: mockPrisma } as any);
  app.setErrorHandler(errorHandler);
  await app.register(positionsRouter, { prefix: '/api/positions' });
  return app;
}

async function buildNodesTestApp(mockPrisma: MockPrisma) {
  const Fastify = (await import('fastify')).default;
  const { errorHandler } = await import('../../../src/api/middleware/error.js');

  const app = Fastify({ logger: false });
  app.decorate('ctx', { prisma: mockPrisma } as any);
  app.setErrorHandler(errorHandler);
  await app.register(nodesRouter, { prefix: '/api/nodes' });
  return app;
}

async function buildIntentsTestApp(mockPrisma: MockPrisma) {
  const Fastify = (await import('fastify')).default;
  const { errorHandler } = await import('../../../src/api/middleware/error.js');

  const app = Fastify({ logger: false });
  app.decorate('ctx', { prisma: mockPrisma } as any);
  app.setErrorHandler(errorHandler);
  app.decorate('zeroOrphanPolicy', { evaluateTermination: vi.fn() } as any);
  app.decorate('budgetPolicy', { evaluateCompPackageLink: vi.fn() } as any);
  app.decorate('cycleDetectionPolicy', { evaluateReportsToChange: vi.fn() } as any);
  await app.register(intentsRouter, { prefix: '/api/intents' });
  return app;
}

async function buildSnapshotsTestApp(mockPrisma: MockPrisma) {
  const Fastify = (await import('fastify')).default;
  const { errorHandler } = await import('../../../src/api/middleware/error.js');

  const app = Fastify({ logger: false });
  app.decorate('ctx', { prisma: mockPrisma } as any);
  app.setErrorHandler(errorHandler);
  await app.register(snapshotsRouter, { prefix: '/api/snapshots' });
  return app;
}

// ============================================================================
// T052 Contract Tests
// ============================================================================

describe('T052 - API Contract Tests', () => {
  // ==========================================================================
  // Contract: Error Response Format
  // ==========================================================================

  describe('Error Response Format Contract', () => {
    it('should return error response with code, message, and optional details', async () => {
      const mockPrisma = createMockPrisma();
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      const app = await buildActorsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/550e8400-e29b-41d4-a716-446655440000'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBeDefined();
      expect(typeof body.error.code).toBe('string');
      expect(body.error.message).toBeDefined();
      expect(typeof body.error.message).toBe('string');

      await app.close();
    });

    it('should include details for policy-blocked errors', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor({ status: 'ACTIVE' });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.intent.create.mockResolvedValue(createMockIntent({
        type: 'TERMINATE',
        actorId: actor.id,
        positionId: null
      }) as any);

      const app = await buildIntentsTestApp(mockPrisma);

      // Override policy to block
      app.zeroOrphanPolicy = {
        evaluateTermination: vi.fn().mockResolvedValue({
          policy: 'ZeroOrphanPolicy',
          passed: false,
          blocked: true,
          reason: 'Actor is the only manager and would leave orphan nodes',
          details: {
            managedNodes: [
              {
                nodeId: '770e8400-e29b-41d4-a716-446655440000',
                name: 'Backend Team',
                alternatives: [
                  { actorId: '550e8400-e29b-41d4-a716-446655440001', name: 'Alice' }
                ]
              }
            ]
          }
        })
      } as any;

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'TERMINATE',
          actorId: actor.id,
          exitType: 'voluntary',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POLICY_BLOCKED');
      expect(body.error.details).toBeDefined();
      expect(body.error.details.managedNodes).toBeDefined();

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: AssignActorToPosition
  // ==========================================================================

  describe('Contract: AssignActorToPosition', () => {
    it('should return correct structure for successful assignment', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();
      const position = createMockPosition();
      const intent = createMockIntent({
        type: 'ASSIGN',
        actorId: actor.id,
        positionId: position.id
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);
      mockPrisma.policyEvaluation.create.mockResolvedValue({} as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'ASSIGN',
          actorId: actor.id,
          positionId: position.id,
          reason: 'New hire onboarding',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBeDefined();
      expect(body.data.status).toBeDefined();
      expect(body.data.actorId).toBe(actor.id);

      await app.close();
    });

    it('should return POSITION_OCCUPIED error when position is taken', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();
      const occupiedPosition = createMockPosition({ status: 'OCCUPIED', currentActorId: 'other-actor' });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.position.findUnique.mockResolvedValue(occupiedPosition as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'ASSIGN',
          actorId: actor.id,
          positionId: occupiedPosition.id,
          reason: 'New hire',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POSITION_OCCUPIED');
      expect(body.error.details.occupiedBy).toBeDefined();

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: TerminateRelationship
  // ==========================================================================

  describe('Contract: TerminateRelationship', () => {
    it('should return correct structure for voluntary termination', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor({ status: 'ACTIVE' });
      const intent = createMockIntent({
        type: 'TERMINATE',
        actorId: actor.id,
        positionId: null
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);
      mockPrisma.policyEvaluation.create.mockResolvedValue({} as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'TERMINATE',
          actorId: actor.id,
          exitType: 'voluntary',
          reason: 'Personal development',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('TERMINATE');
      expect(body.data.actorId).toBe(actor.id);

      await app.close();
    });

    it('should return ORPHAN_DETECTED error when actor is only manager', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor({ status: 'ACTIVE' });
      const intent = createMockIntent({
        type: 'TERMINATE',
        actorId: actor.id,
        positionId: null
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);

      const app = await buildIntentsTestApp(mockPrisma);
      app.zeroOrphanPolicy = {
        evaluateTermination: vi.fn().mockResolvedValue({
          policy: 'ZeroOrphanPolicy',
          passed: false,
          blocked: true,
          reason: 'The employee is the only manager and would leave orphan nodes',
          details: {
            managedNodes: [
              {
                nodeId: '770e8400-e29b-41d4-a716-446655440000',
                name: 'Backend Team',
                alternatives: [
                  { actorId: '550e8400-e29b-41d4-a716-446655440001', name: 'Alice', suggestion: 'Designate as temporary manager' }
                ]
              }
            ]
          }
        })
      } as any;

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'TERMINATE',
          actorId: actor.id,
          exitType: 'voluntary',
          reason: 'Leaving',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POLICY_BLOCKED');
      expect(body.error.details.policy).toBe('ZeroOrphanPolicy');
      expect(body.error.details.blocked).toBe(true);
      expect(body.error.details.managedNodes).toBeDefined();
      expect(body.error.details.managedNodes[0].alternatives).toBeDefined();

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: LinkCompPackageToPosition
  // ==========================================================================

  describe('Contract: LinkCompPackageToPosition', () => {
    it('should return correct structure for successful comp package link', async () => {
      const mockPrisma = createMockPrisma();
      const position = createMockPosition();
      const compPackage = createMockCompPackage();
      const intent = createMockIntent({
        type: 'UPDATE_COMP',
        actorId: '550e8400-e29b-41d4-a716-446655440000',
        positionId: position.id,
        compPackageId: compPackage.id
      });

      mockPrisma.actor.findUnique.mockResolvedValue({ id: intent.createdById, name: 'Creator' } as any);
      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.compPackage.findUnique.mockResolvedValue(compPackage as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);
      mockPrisma.policyEvaluation.create.mockResolvedValue({} as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'UPDATE_COMP',
          actorId: intent.createdById,
          positionId: position.id,
          compPackageId: compPackage.id,
          reason: 'Position leveling',
          createdById: intent.createdById
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('UPDATE_COMP');

      await app.close();
    });

    it('should return BUDGET_EXCEEDED error when budget would be exceeded', async () => {
      const mockPrisma = createMockPrisma();
      const position = createMockPosition();
      const compPackage = createMockCompPackage();
      const intent = createMockIntent({
        type: 'UPDATE_COMP',
        actorId: '550e8400-e29b-41d4-a716-446655440000',
        positionId: position.id,
        compPackageId: compPackage.id
      });

      mockPrisma.actor.findUnique.mockResolvedValue({ id: intent.createdById, name: 'Creator' } as any);
      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.compPackage.findUnique.mockResolvedValue(compPackage as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);

      const app = await buildIntentsTestApp(mockPrisma);
      app.budgetPolicy = {
        evaluateCompPackageLink: vi.fn().mockResolvedValue({
          policy: 'BudgetPolicy',
          passed: false,
          blocked: true,
          reason: 'Linking would exceed node annual budget',
          details: {
            currentUtilization: '85%',
            projectedUtilization: '115%',
            excessAmount: 60000
          }
        })
      } as any;

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'UPDATE_COMP',
          actorId: intent.createdById,
          positionId: position.id,
          compPackageId: compPackage.id,
          reason: 'Position leveling',
          createdById: intent.createdById
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POLICY_BLOCKED');
      expect(body.error.details.currentUtilization).toBe('85%');
      expect(body.error.details.projectedUtilization).toBe('115%');
      expect(body.error.details.excessAmount).toBe(60000);

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: QueryActorHistory
  // ==========================================================================

  describe('Contract: QueryActorHistory', () => {
    it('should return correct structure for actor history', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();
      const events = [
        {
          id: '990e8400-e29b-41d4-a716-446655440001',
          type: 'ActorAssigned',
          timestamp: new Date('2025-03-15T09:00:00Z'),
          payload: {
            actorId: actor.id,
            positionId: '660e8400-e29b-41d4-a716-446655440000',
            positionTitle: 'Engineer'
          }
        },
        {
          id: '990e8400-e29b-41d4-a716-446655440002',
          type: 'ActorTransferred',
          timestamp: new Date('2026-01-10T14:00:00Z'),
          payload: {
            from_position: '660e8400-e29b-41d4-a716-446655440000',
            to_position: '660e8400-e29b-41d4-a716-446655440001',
            to_position_title: 'Senior Engineer'
          }
        }
      ];

      mockPrisma.event.findMany.mockResolvedValue(events as any);

      const app = await buildSnapshotsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.actor_id).toBe(actor.id);
      expect(body.data.actor_name).toBe(actor.name);
      expect(body.data.events).toHaveLength(2);
      expect(body.data.events[0].type).toBe('ActorAssigned');
      expect(body.data.events[1].type).toBe('ActorTransferred');
      expect(body.data.events[1].payload.to_position_title).toBe('Senior Engineer');

      await app.close();
    });

    it('should filter actor history by date range', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();

      mockPrisma.event.findMany.mockResolvedValue([]);

      const app = await buildSnapshotsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}?from=2025-01-01T00:00:00Z&to=2026-12-31T23:59:59Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.event.findMany).toHaveBeenCalled();

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: Data Validation Rules
  // ==========================================================================

  describe('Contract: Data Validation Rules', () => {
    it('should reject invalid actor_id format', async () => {
      const mockPrisma = createMockPrisma();
      const app = await buildActorsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('VALIDATION_ERROR');

      await app.close();
    });

    it('should reject invalid position_id format', async () => {
      const mockPrisma = createMockPrisma();
      const app = await buildPositionsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('VALIDATION_ERROR');

      await app.close();
    });

    it('should reject exit_type that is not in enum', async () => {
      const mockPrisma = createMockPrisma();
      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'TERMINATE',
          actorId: '550e8400-e29b-41d4-a716-446655440000',
          exitType: 'invalid_exit',
          createdById: '550e8400-e29b-41d4-a716-446655440000'
        }
      });

      expect(response.statusCode).toBe(400);

      await app.close();
    });

    it('should reject reason exceeding 500 characters', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();
      const position = createMockPosition();

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.position.findUnique.mockResolvedValue(position as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'ASSIGN',
          actorId: actor.id,
          positionId: position.id,
          reason: 'a'.repeat(501),
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(400);

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: Pagination Response Format
  // ==========================================================================

  describe('Contract: Pagination Response Format', () => {
    it('should return meta with total, page, limit for list endpoints', async () => {
      const mockPrisma = createMockPrisma();

      mockPrisma.actor.findMany.mockResolvedValue([] as any);
      mockPrisma.actor.count.mockResolvedValue(100);

      const app = await buildActorsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors?page=2&limit=10'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.meta).toBeDefined();
      expect(body.meta.total).toBe(100);
      expect(body.meta.page).toBe(2);
      expect(body.meta.limit).toBe(10);
      expect(body.data).toBeDefined();

      await app.close();
    });

    it('should return single entity without meta for get by id', async () => {
      const mockPrisma = createMockPrisma();
      const actor = createMockActor();

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);

      const app = await buildActorsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'GET',
        url: `/api/actors/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toBeDefined();
      expect(body.data.id).toBe(actor.id);
      expect(body.meta).toBeUndefined();

      await app.close();
    });
  });

  // ==========================================================================
  // Contract: Intent Status Transitions
  // ==========================================================================

  describe('Contract: Intent Status Transitions', () => {
    it('should allow cancel on pending intent', async () => {
      const mockPrisma = createMockPrisma();
      const intent = createMockIntent({ status: 'PENDING' });

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'CANCELLED' } as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/cancel`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('CANCELLED');

      await app.close();
    });

    it('should allow execute on approved intent', async () => {
      const mockPrisma = createMockPrisma();
      const intent = createMockIntent({ status: 'APPROVED' });

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'EXECUTED' } as any);
      mockPrisma.event.create.mockResolvedValue({} as any);

      const app = await buildIntentsTestApp(mockPrisma);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/execute`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('EXECUTED');

      await app.close();
    });
  });
});
