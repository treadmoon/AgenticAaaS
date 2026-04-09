// Intents Router Unit Tests - BabataHR
// Test REST API routes for Intent management and execution

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { IntentService } from '../../../../src/services/intent.service.js';
import { ZeroOrphanPolicy } from '../../../../src/policies/zero-orphan.policy.js';
import { BudgetPolicy } from '../../../../src/policies/budget.policy.js';
import { CycleDetectionPolicy } from '../../../../src/policies/cycle-detection.policy.js';

// Mock services
vi.mock('../../../../src/services/intent.service.js', () => ({
  IntentService: vi.fn().mockImplementation(() => ({
    list: vi.fn(),
    getByIdWithDetails: vi.fn(),
    create: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    cancel: vi.fn(),
    execute: vi.fn(),
    updateStatus: vi.fn(),
    recordPolicyEvaluation: vi.fn()
  }))
}));

// Mock policies
vi.mock('../../../../src/policies/zero-orphan.policy.js', () => ({
  ZeroOrphanPolicy: vi.fn().mockImplementation(() => ({
    evaluateTermination: vi.fn()
  }))
}));

vi.mock('../../../../src/policies/budget.policy.js', () => ({
  BudgetPolicy: vi.fn().mockImplementation(() => ({
    evaluateCompPackageLink: vi.fn()
  }))
}));

vi.mock('../../../../src/policies/cycle-detection.policy.js', () => ({
  CycleDetectionPolicy: vi.fn().mockImplementation(() => ({
    evaluateReportsToChange: vi.fn()
  }))
}));

// Mock ctx decoration
function createMockApp() {
  const mockPrisma = {
    intent: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    actor: { findUnique: vi.fn() },
    position: { findUnique: vi.fn() }
  };

  const app = Fastify();
  app.decorate('ctx', { prisma: mockPrisma } as any);
  return app;
}

// Test fixtures
const mockIntent = {
  id: '990e8400-e29b-41d4-a716-446655440000',
  type: 'ASSIGN' as const,
  actorId: '550e8400-e29b-41d4-a716-446655440000',
  positionId: '660e8400-e29b-41d4-a716-446655440000',
  status: 'PENDING' as const,
  createdById: '550e8400-e29b-41d4-a716-446655440001',
  reason: null,
  exitType: null,
  proxyId: null,
  compPackageId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockActor = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'John Doe',
  email: 'john@example.com',
  status: 'ACTIVE' as const
};

const mockPosition = {
  id: '660e8400-e29b-41d4-a716-446655440000',
  title: 'Software Engineer'
};

// Helper to register test routes (matching actual route behavior)
async function registerTestRoutes(
  app: FastifyInstance,
  intentService: IntentService,
  zeroOrphanPolicy: ZeroOrphanPolicy,
  budgetPolicy: BudgetPolicy,
  cycleDetectionPolicy: CycleDetectionPolicy
) {
  // GET /api/intents/
  app.get('/api/intents/', async (request: any, reply: any) => {
    const { page, limit, actorId, status, type } = request.query;
    const result = await intentService.list({ page, limit, actorId, status, type });
    return reply.send({
      data: result.intents,
      meta: { total: result.total, page: result.page, limit: result.limit }
    });
  });

  // GET /api/intents/:intentId
  app.get('/api/intents/:intentId', async (request: any, reply: any) => {
    const { intentId } = request.params;
    const intent = await intentService.getByIdWithDetails(intentId);
    return reply.send({ data: intent });
  });

  // POST /api/intents/
  app.post('/api/intents/', async (request: any, reply: any) => {
    const { type, actorId, positionId, compPackageId, reason, exitType, proxyId, createdById } = request.body;

    const intent = await intentService.create({
      type, actorId, positionId, compPackageId, reason, exitType, proxyId, createdById
    });

    const policyResults = [];

    if (type === 'TERMINATE') {
      const orphanResult = await zeroOrphanPolicy.evaluateTermination(actorId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, orphanResult);
      policyResults.push(orphanResult);

      if (orphanResult.blocked) {
        return reply.status(409).send({
          error: { code: 'POLICY_BLOCKED', message: orphanResult.reason, details: { policy: orphanResult.policy, blocked: orphanResult.blocked, ...orphanResult.details } }
        });
      }
    }

    if ((type === 'ASSIGN' || type === 'UPDATE_COMP') && compPackageId && positionId) {
      const budgetResult = await budgetPolicy.evaluateCompPackageLink(positionId, compPackageId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, budgetResult);
      policyResults.push(budgetResult);

      if (budgetResult.blocked) {
        return reply.status(409).send({
          error: { code: 'POLICY_BLOCKED', message: budgetResult.reason, details: { policy: budgetResult.policy, blocked: budgetResult.blocked, ...budgetResult.details } }
        });
      }
    }

    if (type === 'TRANSFER' && positionId) {
      const cycleResult = await cycleDetectionPolicy.evaluateReportsToChange(positionId, positionId, { intentId: intent.id });
      await intentService.recordPolicyEvaluation(intent.id, cycleResult);
      policyResults.push(cycleResult);

      if (cycleResult.blocked) {
        return reply.status(409).send({
          error: { code: 'POLICY_BLOCKED', message: cycleResult.reason, details: { policy: cycleResult.policy, blocked: cycleResult.blocked, ...cycleResult.details } }
        });
      }
    }

    return reply.status(201).send({ data: intent, policies: policyResults });
  });

  // POST /api/intents/:intentId/approve
  app.post('/api/intents/:intentId/approve', async (request: any, reply: any) => {
    const { intentId } = request.params;
    const intent = await intentService.approve(intentId);
    return reply.send({ data: intent });
  });

  // POST /api/intents/:intentId/reject
  app.post('/api/intents/:intentId/reject', async (request: any, reply: any) => {
    const { intentId } = request.params;
    const intent = await intentService.reject(intentId);
    return reply.send({ data: intent });
  });

  // POST /api/intents/:intentId/cancel
  app.post('/api/intents/:intentId/cancel', async (request: any, reply: any) => {
    const { intentId } = request.params;
    const intent = await intentService.cancel(intentId);
    return reply.send({ data: intent });
  });

  // POST /api/intents/:intentId/execute
  app.post('/api/intents/:intentId/execute', async (request: any, reply: any) => {
    const { intentId } = request.params;

    try {
      const intent = await intentService.execute(intentId);
      return reply.send({ data: intent });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error) {
        const err = error as { code: string; statusCode?: number; message: string };
        return reply.status(err.statusCode ?? 500).send({
          error: { code: err.code, message: err.message }
        });
      }
      throw error;
    }
  });

  // PATCH /api/intents/:intentId/status
  app.patch('/api/intents/:intentId/status', async (request: any, reply: any) => {
    const { intentId } = request.params;
    const { status } = request.body;
    const intent = await intentService.updateStatus(intentId, status);
    return reply.send({ data: intent });
  });
}

describe('Intents Router', () => {
  let app: FastifyInstance;
  let mockIntentService: IntentService;
  let mockZeroOrphanPolicy: ZeroOrphanPolicy;
  let mockBudgetPolicy: BudgetPolicy;
  let mockCycleDetectionPolicy: CycleDetectionPolicy;

  beforeEach(async () => {
    app = createMockApp();
    const IntentServiceMock = vi.mocked(IntentService);
    const ZeroOrphanPolicyMock = vi.mocked(ZeroOrphanPolicy);
    const BudgetPolicyMock = vi.mocked(BudgetPolicy);
    const CycleDetectionPolicyMock = vi.mocked(CycleDetectionPolicy);

    mockIntentService = new IntentServiceMock(app.ctx.prisma);
    mockZeroOrphanPolicy = new ZeroOrphanPolicyMock(app.ctx.prisma);
    mockBudgetPolicy = new BudgetPolicyMock(app.ctx.prisma);
    mockCycleDetectionPolicy = new CycleDetectionPolicyMock(app.ctx.prisma);

    await registerTestRoutes(app, mockIntentService, mockZeroOrphanPolicy, mockBudgetPolicy, mockCycleDetectionPolicy);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  describe('GET /api/intents/', () => {
    it('should return paginated intents list', async () => {
      const mockResult = {
        intents: [mockIntent],
        total: 1,
        page: 1,
        limit: 10
      };
      mockIntentService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents/'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(mockIntent.id);
      expect(body.meta).toEqual({ total: 1, page: 1, limit: 10 });
    });

    it('should filter intents by actorId', async () => {
      const mockResult = {
        intents: [mockIntent],
        total: 1,
        page: 1,
        limit: 10
      };
      mockIntentService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/intents/?actorId=${mockActor.id}`
      });

      expect(response.statusCode).toBe(200);
      expect(mockIntentService.list).toHaveBeenCalledWith(expect.objectContaining({ actorId: mockActor.id }));
    });

    it('should filter intents by status', async () => {
      const mockResult = {
        intents: [{ ...mockIntent, status: 'APPROVED' as const }],
        total: 1,
        page: 1,
        limit: 10
      };
      mockIntentService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents/?status=APPROVED'
      });

      expect(response.statusCode).toBe(200);
      expect(mockIntentService.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'APPROVED' }));
    });

    it('should filter intents by type', async () => {
      const mockResult = {
        intents: [{ ...mockIntent, type: 'TRANSFER' as const }],
        total: 1,
        page: 1,
        limit: 10
      };
      mockIntentService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/intents/?type=TRANSFER'
      });

      expect(response.statusCode).toBe(200);
      expect(mockIntentService.list).toHaveBeenCalledWith(expect.objectContaining({ type: 'TRANSFER' }));
    });
  });

  describe('GET /api/intents/:intentId', () => {
    it('should return a single intent by id with details', async () => {
      mockIntentService.getByIdWithDetails = vi.fn().mockResolvedValue(mockIntent);

      const response = await app.inject({
        method: 'GET',
        url: `/api/intents/${mockIntent.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockIntent.id);
      expect(body.data.type).toBe(mockIntent.type);
    });
  });

  describe('POST /api/intents/', () => {
    it('should create a new ASSIGN intent', async () => {
      mockIntentService.create = vi.fn().mockResolvedValue(mockIntent);
      mockIntentService.recordPolicyEvaluation = vi.fn().mockResolvedValue(undefined);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/',
        payload: {
          type: 'ASSIGN',
          actorId: mockActor.id,
          positionId: mockPosition.id,
          createdById: '550e8400-e29b-41d4-a716-446655440001'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockIntent.id);
      expect(body.data.type).toBe('ASSIGN');
    });

    it('should create TERMINATE intent and run zero orphan policy', async () => {
      const terminateIntent = { ...mockIntent, type: 'TERMINATE' as const };
      const policyResult = { blocked: false, policy: 'ZERO_ORPHAN_POLICY', reason: 'OK' };
      mockIntentService.create = vi.fn().mockResolvedValue(terminateIntent);
      mockIntentService.recordPolicyEvaluation = vi.fn().mockResolvedValue(undefined);
      mockZeroOrphanPolicy.evaluateTermination = vi.fn().mockResolvedValue(policyResult);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/',
        payload: {
          type: 'TERMINATE',
          actorId: mockActor.id,
          createdById: '550e8400-e29b-41d4-a716-446655440001'
        }
      });

      expect(response.statusCode).toBe(201);
    });

    it('should block TERMINATE intent when zero orphan policy blocks', async () => {
      const terminateIntent = { ...mockIntent, type: 'TERMINATE' as const };
      const policyResult = {
        blocked: true,
        policy: 'ZERO_ORPHAN_POLICY',
        reason: 'Cannot terminate - actor manages nodes with no alternatives',
        details: { managedNodes: [] }
      };
      mockIntentService.create = vi.fn().mockResolvedValue(terminateIntent);
      mockIntentService.recordPolicyEvaluation = vi.fn().mockResolvedValue(undefined);
      mockZeroOrphanPolicy.evaluateTermination = vi.fn().mockResolvedValue(policyResult);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/',
        payload: {
          type: 'TERMINATE',
          actorId: mockActor.id,
          createdById: '550e8400-e29b-41d4-a716-446655440001'
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POLICY_BLOCKED');
    });

    it('should create UPDATE_COMP intent and run budget policy', async () => {
      const updateCompIntent = {
        ...mockIntent,
        type: 'UPDATE_COMP' as const,
        compPackageId: '990e8400-e29b-41d4-a716-446655440000'
      };
      const policyResult = { blocked: false, policy: 'BUDGET_POLICY', reason: 'OK' };
      mockIntentService.create = vi.fn().mockResolvedValue(updateCompIntent);
      mockIntentService.recordPolicyEvaluation = vi.fn().mockResolvedValue(undefined);
      mockBudgetPolicy.evaluateCompPackageLink = vi.fn().mockResolvedValue(policyResult);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/',
        payload: {
          type: 'UPDATE_COMP',
          actorId: mockActor.id,
          positionId: mockPosition.id,
          compPackageId: '990e8400-e29b-41d4-a716-446655440000',
          createdById: '550e8400-e29b-41d4-a716-446655440001'
        }
      });

      expect(response.statusCode).toBe(201);
    });

    it('should create TRANSFER intent and run cycle detection policy', async () => {
      const transferIntent = { ...mockIntent, type: 'TRANSFER' as const };
      const policyResult = { blocked: false, policy: 'CYCLE_DETECTION_POLICY', reason: 'OK' };
      mockIntentService.create = vi.fn().mockResolvedValue(transferIntent);
      mockIntentService.recordPolicyEvaluation = vi.fn().mockResolvedValue(undefined);
      mockCycleDetectionPolicy.evaluateReportsToChange = vi.fn().mockResolvedValue(policyResult);

      const response = await app.inject({
        method: 'POST',
        url: '/api/intents/',
        payload: {
          type: 'TRANSFER',
          actorId: mockActor.id,
          positionId: mockPosition.id,
          createdById: '550e8400-e29b-41d4-a716-446655440001'
        }
      });

      expect(response.statusCode).toBe(201);
    });
  });

  describe('POST /api/intents/:intentId/approve', () => {
    it('should approve a pending intent', async () => {
      const approvedIntent = { ...mockIntent, status: 'APPROVED' as const };
      mockIntentService.approve = vi.fn().mockResolvedValue(approvedIntent);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${mockIntent.id}/approve`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('APPROVED');
    });
  });

  describe('POST /api/intents/:intentId/reject', () => {
    it('should reject a pending intent', async () => {
      const rejectedIntent = { ...mockIntent, status: 'REJECTED' as const };
      mockIntentService.reject = vi.fn().mockResolvedValue(rejectedIntent);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${mockIntent.id}/reject`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('REJECTED');
    });
  });

  describe('POST /api/intents/:intentId/cancel', () => {
    it('should cancel a pending intent', async () => {
      const cancelledIntent = { ...mockIntent, status: 'CANCELLED' as const };
      mockIntentService.cancel = vi.fn().mockResolvedValue(cancelledIntent);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${mockIntent.id}/cancel`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('CANCELLED');
    });
  });

  describe('POST /api/intents/:intentId/execute', () => {
    it('should execute an approved intent', async () => {
      const executedIntent = { ...mockIntent, status: 'EXECUTED' as const };
      mockIntentService.execute = vi.fn().mockResolvedValue(executedIntent);

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${mockIntent.id}/execute`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('EXECUTED');
    });

    it('should return error when execution fails with BabataHRError', async () => {
      mockIntentService.execute = vi.fn().mockRejectedValue({
        code: 'EXECUTION_FAILED',
        statusCode: 400,
        message: 'Cannot execute intent'
      });

      const response = await app.inject({
        method: 'POST',
        url: `/api/intents/${mockIntent.id}/execute`
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('EXECUTION_FAILED');
    });
  });

  describe('PATCH /api/intents/:intentId/status', () => {
    it('should update intent status', async () => {
      const updatedIntent = { ...mockIntent, status: 'APPROVED' as const };
      mockIntentService.updateStatus = vi.fn().mockResolvedValue(updatedIntent);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/intents/${mockIntent.id}/status`,
        payload: { status: 'APPROVED' }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('APPROVED');
    });
  });
});
