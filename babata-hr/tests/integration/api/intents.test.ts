// Intents API Integration Tests - BabataHR
// Full request-response cycle tests for Intent endpoints

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { intentsRouter } from '../../../src/api/routes/intents.js';
import { createMockPrisma, createMockActor, createMockPosition, createMockIntent, MockPrisma } from '../helpers.js';

// ============================================================================
// Tests
// ============================================================================

describe('Intents API', () => {
  let app: FastifyInstance;
  let mockPrisma: MockPrisma;
  let authHeader: { authorization: string };

  beforeEach(async () => {
    mockPrisma = createMockPrisma();

    const Fastify = (await import('fastify')).default;
    const { errorHandler } = await import('../../../src/api/middleware/error.js');

    app = Fastify({ logger: false });

    app.decorate('ctx', { prisma: mockPrisma } as any);
    app.setErrorHandler(errorHandler);

    // Register JWT plugin
    await app.register(fastifyJwt, {
      secret: 'test-secret'
    });

    // Generate auth token for protected routes
    const token = app.jwt.sign({ id: 'user-1', email: 'test@example.com', name: 'Test User', role: 'admin' });
    authHeader = { authorization: `Bearer ${token}` };

    // Mock policy evaluations
    app.decorate('zeroOrphanPolicy', {
      evaluateTermination: vi.fn().mockResolvedValue({
        policy: 'ZeroOrphanPolicy',
        passed: true,
        blocked: false,
        reason: 'No orphans detected'
      })
    });
    app.decorate('budgetPolicy', {
      evaluateCompPackageLink: vi.fn().mockResolvedValue({
        policy: 'BudgetPolicy',
        passed: true,
        blocked: false,
        reason: 'Within budget'
      })
    });
    app.decorate('cycleDetectionPolicy', {
      evaluateReportsToChange: vi.fn().mockResolvedValue({
        policy: 'CycleDetectionPolicy',
        passed: true,
        blocked: false,
        reason: 'No cycle detected'
      })
    });

    await app.register(intentsRouter, { prefix: '/api/intents' });
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  // ==========================================================================
  // GET /api/intents - List Intents
  // ==========================================================================

  describe('GET /api/intents', () => {
    it('should return paginated list of intents', async () => {
      const intents = [createMockIntent(), createMockIntent({ id: '880e8400-e29b-41d4-a716-446655440001' })];

      mockPrisma.intent.findMany.mockResolvedValue(intents as any);
      mockPrisma.intent.count.mockResolvedValue(2);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.meta.total).toBe(2);
    });

    it('should filter intents by actorId', async () => {
      const actorId = '550e8400-e29b-41d4-a716-446655440000';
      const intent = createMockIntent({ actorId });

      mockPrisma.intent.findMany.mockResolvedValue([intent] as any);
      mockPrisma.intent.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: `/api/intents?actorId=${actorId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].actorId).toBe(actorId);
    });

    it('should filter intents by status', async () => {
      const intent = createMockIntent({ status: 'APPROVED' });

      mockPrisma.intent.findMany.mockResolvedValue([intent] as any);
      mockPrisma.intent.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents?status=APPROVED'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data[0].status).toBe('APPROVED');
    });

    it('should filter intents by type', async () => {
      const intent = createMockIntent({ type: 'TERMINATE' });

      mockPrisma.intent.findMany.mockResolvedValue([intent] as any);
      mockPrisma.intent.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents?type=TERMINATE'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data[0].type).toBe('TERMINATE');
    });

    it('should support pagination parameters', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([]);
      mockPrisma.intent.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents?page=2&limit=10'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.intent.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 10,
        take: 10,
        orderBy: { createdAt: 'desc' }
      });
    });
  });

  // ==========================================================================
  // GET /api/intents/:intentId - Get Intent by ID
  // ==========================================================================

  describe('GET /api/intents/:intentId', () => {
    it('should return intent with details', async () => {
      const intent = createMockIntent();
      const intentWithDetails = {
        ...intent,
        actor: { id: intent.actorId, name: 'John Doe', email: 'john@example.com' },
        position: null,
        createdBy: { id: intent.createdById, name: 'John Doe' },
        evaluations: []
      };

      mockPrisma.intent.findUnique.mockResolvedValue(intentWithDetails as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/intents/${intent.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(intent.id);
      expect(body.data.actor.name).toBe('John Doe');
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INTENT_NOT_FOUND');
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/intents/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // POST /api/intents - Create Intent
  // ==========================================================================

  describe('POST /api/intents', () => {
    it('should create a new ASSIGN intent', async () => {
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

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        headers: authHeader,
        payload: {
          type: 'ASSIGN',
          actorId: actor.id,
          positionId: position.id,
          reason: 'New hire',
          createdById: actor.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('ASSIGN');
      expect(body.data.actorId).toBe(actor.id);
    });

    it('should create a new TERMINATE intent', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const intent = createMockIntent({
        type: 'TERMINATE',
        actorId: actor.id,
        positionId: null
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);
      mockPrisma.policyEvaluation.create.mockResolvedValue({} as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        headers: authHeader,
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
    });

    it('should return 409 when TERMINATE is blocked by policy', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const intent = createMockIntent({
        type: 'TERMINATE',
        actorId: actor.id,
        positionId: null
      });

      // Override the policy to block
      app.zeroOrphanPolicy = {
        evaluateTermination: vi.fn().mockResolvedValue({
          policy: 'ZeroOrphanPolicy',
          passed: false,
          blocked: true,
          reason: 'Actor is the only manager of some nodes',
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
      };

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.intent.create.mockResolvedValue(intent as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        headers: authHeader,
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
    });

    it('should return 400 when actorId is missing', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'ASSIGN',
          positionId: '660e8400-e29b-41d4-a716-446655440000',
          createdById: '550e8400-e29b-41d4-a716-446655440000'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for invalid intent type', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/intents',
        payload: {
          type: 'INVALID_TYPE',
          actorId: '550e8400-e29b-41d4-a716-446655440000',
          createdById: '550e8400-e29b-41d4-a716-446655440000'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for invalid exitType', async () => {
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
    });

    it('should return 400 when reason exceeds 500 characters', async () => {
      const actor = createMockActor();
      const position = createMockPosition();

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.position.findUnique.mockResolvedValue(position as any);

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
    });
  });

  // ==========================================================================
  // POST /api/intents/:intentId/approve - Approve Intent
  // ==========================================================================

  describe('POST /api/intents/:intentId/approve', () => {
    it('should approve a pending intent', async () => {
      const intent = createMockIntent(); // default status: PENDING

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'APPROVED' } as any);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/approve`,
        headers: authHeader
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('APPROVED');
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099/approve',
        headers: authHeader
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/intents/:intentId/reject - Reject Intent
  // ==========================================================================

  describe('POST /api/intents/:intentId/reject', () => {
    it('should reject a pending intent', async () => {
      const intent = createMockIntent(); // default status: PENDING

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'REJECTED' } as any);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/reject`,
        headers: authHeader
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('REJECTED');
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099/reject',
        headers: authHeader
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/intents/:intentId/cancel - Cancel Intent
  // ==========================================================================

  describe('POST /api/intents/:intentId/cancel', () => {
    it('should cancel a pending intent', async () => {
      const intent = createMockIntent(); // default status: PENDING

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'CANCELLED' } as any);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/cancel`,
        headers: authHeader
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('CANCELLED');
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099/cancel',
        headers: authHeader
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/intents/:intentId/execute - Execute Intent
  // ==========================================================================

  describe('POST /api/intents/:intentId/execute', () => {
    it('should execute an approved intent', async () => {
      const actor = createMockActor({ status: 'ACTIVE', currentPositionId: null });
      const intent = createMockIntent({ type: 'TERMINATE', actorId: actor.id, status: 'APPROVED' });
      const intentWithDetails = {
        ...intent,
        actor: { id: actor.id, name: actor.name, email: actor.email },
        position: null,
        createdBy: { id: actor.id, name: actor.name },
        evaluations: []
      };

      mockPrisma.intent.findUnique.mockResolvedValue(intentWithDetails as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'EXECUTED' } as any);
      mockPrisma.intent.count.mockResolvedValue(0);
      mockPrisma.actor.findUnique.mockResolvedValue({ ...actor, currentPosition: null } as any);
      mockPrisma.actor.update.mockResolvedValue(actor as any);
      mockPrisma.eventStore.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.create.mockResolvedValue({
        id: 'evt1', aggregateId: actor.id, aggregateType: 'Actor',
        eventType: 'ActorTerminated', payload: {}, metadata: null, version: 1, timestamp: new Date()
      } as any);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${intent.id}/execute`,
        headers: authHeader
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('EXECUTED');
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099/execute',
        headers: authHeader
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // PATCH /api/intents/:intentId/status - Update Intent Status
  // ==========================================================================

  describe('PATCH /api/intents/:intentId/status', () => {
    it('should update intent status', async () => {
      const intent = createMockIntent(); // default status: PENDING

      mockPrisma.intent.findUnique.mockResolvedValue(intent as any);
      mockPrisma.intent.update.mockResolvedValue({ ...intent, status: 'CANCELLED' } as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/intents/${intent.id}/status`,
        headers: authHeader,
        payload: {
          status: 'CANCELLED'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('CANCELLED');
    });

    it('should return 400 for invalid status value', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440000/status',
        headers: authHeader,
        payload: {
          status: 'EXECUTED'
        }
      });

      // EXECUTED is not a valid status for the update endpoint
      expect(response.statusCode).toBe(400);
    });

    it('should return 404 when intent not found', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/intents/880e8400-e29b-41d4-a716-446655440099/status',
        headers: authHeader,
        payload: {
          status: 'CANCELLED'
        }
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
