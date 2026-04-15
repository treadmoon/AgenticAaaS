// Intent Service Unit Tests
// Tests for IntentService business logic

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IntentService, CreateIntentInput } from '../../../src/services/intent.service';
import { NotFoundError, IntentNotPendingError, ValidationError } from '../../../src/lib/errors';
import { IntentType, IntentStatus } from '../../../src/lib/validation';

// Mock the EventStore
vi.mock('../../../src/lib/event-store', () => ({
  EventStore: vi.fn().mockImplementation(() => ({
    append: vi.fn().mockResolvedValue({ id: 'event-1' })
  }))
}));

// Mock the SnapshotStore
vi.mock('../../../src/lib/snapshot', () => ({
  SnapshotStore: vi.fn().mockImplementation(() => ({}))
}));

// Mock Prisma Client
const createMockPrisma = () => ({
  actor: {
    findUnique: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  position: {
    findUnique: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  compPackage: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  intent: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
  },
  policyEvaluation: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  eventStore: {
    findFirst: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
  },
  snapshot: {
    findFirst: vi.fn(),
    upsert: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
});

type MockPrisma = ReturnType<typeof createMockPrisma>;

const mockActor = {
  id: 'actor-1',
  name: 'John Doe',
  email: 'john@example.com',
  status: 'ACTIVE',
  skillTags: [],
  currentPositionId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPosition = {
  id: 'position-1',
  title: 'Software Engineer',
  status: 'VACANT',
  nodeId: 'node-1',
  currentActorId: null,
  reportsToId: null,
  proxyId: null,
  compPackageId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  node: {
    id: 'node-1',
    name: 'Engineering',
  },
};

const mockCompPackage = {
  id: 'comp-1',
  name: 'Level 3 Package',
  basePay: 100000,
  bonusRatio: 0.15,
  allowance: 5000,
  gradeBand: 'L3',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const createMockIntent = (overrides: Partial<{
  id: string;
  type: IntentType;
  status: IntentStatus;
  reason: string | null;
  actorId: string;
  positionId: string | null;
  compPackageId: string | null;
  proxyId: string | null;
  exitType: 'voluntary' | 'involuntary' | 'retirement' | null;
  createdById: string;
}> = {}): typeof mockIntent => ({
  id: 'intent-1',
  type: 'ASSIGN',
  status: 'PENDING',
  reason: 'New hire',
  actorId: 'actor-1',
  positionId: 'position-1',
  compPackageId: null,
  proxyId: null,
  exitType: null,
  createdById: 'actor-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const mockIntent = createMockIntent();

const mockPolicyEvaluation = {
  id: 'eval-1',
  intentId: 'intent-1',
  policy: 'BudgetPolicy',
  passed: true,
  blocked: false,
  reason: null,
  createdAt: new Date(),
};

describe('IntentService', () => {
  let service: IntentService;
  let mockPrisma: MockPrisma;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma = createMockPrisma();
    service = new IntentService(mockPrisma as any);
  });

  // =============================================================================
  // Intent Creation Tests
  // =============================================================================

  describe('create', () => {
    const baseInput: CreateIntentInput = {
      type: 'ASSIGN',
      actorId: 'actor-1',
      positionId: 'position-1',
      createdById: 'actor-1',
      reason: 'New hire',
    };

    it('should create an ASSIGN intent successfully', async () => {
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor) // actor lookup
        .mockResolvedValueOnce(mockActor); // createdBy lookup
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.intent.create.mockResolvedValue(mockIntent);

      const result = await service.create(baseInput);

      expect(result).toMatchObject({
        id: mockIntent.id,
        type: 'ASSIGN',
        status: 'PENDING',
        actorId: 'actor-1',
        positionId: 'position-1',
      });
      expect(mockPrisma.intent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'ASSIGN',
          actorId: 'actor-1',
          positionId: 'position-1',
          createdById: 'actor-1',
          status: 'PENDING',
        }),
      });
    });

    it('should create a TRANSFER intent successfully', async () => {
      const transferIntent = createMockIntent({ type: 'TRANSFER' });
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.intent.create.mockResolvedValue(transferIntent);

      const input = { ...baseInput, type: 'TRANSFER' as const };
      const result = await service.create(input);

      expect(result.type).toBe('TRANSFER');
    });

    it('should create a TERMINATE intent successfully', async () => {
      const terminateIntent = createMockIntent({ type: 'TERMINATE', positionId: null });
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.intent.create.mockResolvedValue(terminateIntent);

      const input: CreateIntentInput = {
        type: 'TERMINATE',
        actorId: 'actor-1',
        createdById: 'actor-1',
        reason: 'Resignation',
        exitType: 'voluntary',
      };
      const result = await service.create(input);

      expect(result.type).toBe('TERMINATE');
      expect(result.positionId).toBeNull();
    });

    it('should create an UPDATE_COMP intent with comp package', async () => {
      const updateCompIntent = createMockIntent({ type: 'UPDATE_COMP' });
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockCompPackage);
      mockPrisma.intent.create.mockResolvedValue(updateCompIntent);

      const input: CreateIntentInput = {
        type: 'UPDATE_COMP',
        actorId: 'actor-1',
        positionId: 'position-1',
        compPackageId: 'comp-1',
        createdById: 'actor-1',
        reason: 'Annual review',
      };
      const result = await service.create(input);

      expect(result.type).toBe('UPDATE_COMP');
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(service.create(baseInput)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when createdBy actor does not exist', async () => {
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor) // actor exists
        .mockResolvedValueOnce(null); // createdBy does not exist

      await expect(service.create(baseInput)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(service.create(baseInput)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when comp package does not exist', async () => {
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      const input: CreateIntentInput = {
        ...baseInput,
        type: 'UPDATE_COMP',
        compPackageId: 'comp-invalid',
      };

      await expect(service.create(input)).rejects.toThrow(NotFoundError);
    });

    it('should create intent without optional positionId', async () => {
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(mockActor);
      mockPrisma.intent.create.mockResolvedValue(createMockIntent({ positionId: null }));

      const input: CreateIntentInput = {
        type: 'TERMINATE',
        actorId: 'actor-1',
        createdById: 'actor-1',
        reason: 'Resignation',
      };

      const result = await service.create(input);
      expect(result.positionId).toBeNull();
    });
  });

  // =============================================================================
  // Intent State Management Tests
  // =============================================================================

  describe('getById', () => {
    it('should return intent by id', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(mockIntent);

      const result = await service.getById('intent-1');

      expect(result).toMatchObject({
        id: 'intent-1',
        type: 'ASSIGN',
        status: 'PENDING',
      });
    });

    it('should throw NotFoundError when intent does not exist', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      await expect(service.getById('nonexistent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('getByIdWithDetails', () => {
    it('should return intent with details', async () => {
      const intentWithDetails = {
        ...mockIntent,
        actor: { id: 'actor-1', name: 'John Doe', email: 'john@example.com' },
        position: { ...mockPosition, node: { id: 'node-1', name: 'Engineering' } },
        createdBy: { id: 'actor-1', name: 'John Doe' },
        evaluations: [mockPolicyEvaluation],
      };
      mockPrisma.intent.findUnique.mockResolvedValue(intentWithDetails);

      const result = await service.getByIdWithDetails('intent-1');

      expect(result).toMatchObject({
        id: 'intent-1',
        actor: { id: 'actor-1', name: 'John Doe' },
        position: { id: 'position-1', title: 'Software Engineer', nodeName: 'Engineering' },
      });
      expect(result.evaluations).toHaveLength(1);
    });

    it('should throw NotFoundError when intent does not exist', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      await expect(service.getByIdWithDetails('nonexistent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should list intents with pagination', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(1);

      const result = await service.list({ page: 1, limit: 20 });

      expect(result.intents).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter intents by actorId', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(1);

      await service.list({ actorId: 'actor-1' });

      expect(mockPrisma.intent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ actorId: 'actor-1' }),
        })
      );
    });

    it('should filter intents by status', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(1);

      await service.list({ status: 'PENDING' });

      expect(mockPrisma.intent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDING' }),
        })
      );
    });

    it('should filter intents by type', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(1);

      await service.list({ type: 'ASSIGN' });

      expect(mockPrisma.intent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ type: 'ASSIGN' }),
        })
      );
    });

    it('should use default pagination when not provided', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(1);

      const result = await service.list();

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });

  describe('updateStatus', () => {
    it('should transition from PENDING to APPROVED', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const approvedIntent = createMockIntent({ status: 'APPROVED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(approvedIntent);

      const result = await service.updateStatus('intent-1', 'APPROVED');

      expect(result.status).toBe('APPROVED');
    });

    it('should transition from PENDING to REJECTED', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const rejectedIntent = createMockIntent({ status: 'REJECTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(rejectedIntent);

      const result = await service.updateStatus('intent-1', 'REJECTED');

      expect(result.status).toBe('REJECTED');
    });

    it('should transition from PENDING to CANCELLED', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const cancelledIntent = createMockIntent({ status: 'CANCELLED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(cancelledIntent);

      const result = await service.updateStatus('intent-1', 'CANCELLED');

      expect(result.status).toBe('CANCELLED');
    });

    it('should throw IntentNotPendingError for invalid transition from PENDING to EXECUTED', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);

      await expect(service.updateStatus('intent-1', 'EXECUTED')).rejects.toThrow(
        IntentNotPendingError
      );
    });

    it('should throw IntentNotPendingError when transitioning from REJECTED', async () => {
      const rejectedIntent = createMockIntent({ status: 'REJECTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(rejectedIntent);

      await expect(service.updateStatus('intent-1', 'APPROVED')).rejects.toThrow(
        IntentNotPendingError
      );
    });

    it('should throw IntentNotPendingError when transitioning from EXECUTED', async () => {
      const executedIntent = createMockIntent({ status: 'EXECUTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(executedIntent);

      await expect(service.updateStatus('intent-1', 'CANCELLED')).rejects.toThrow(
        IntentNotPendingError
      );
    });

    it('should throw NotFoundError when intent does not exist', async () => {
      mockPrisma.intent.findUnique.mockResolvedValue(null);

      await expect(service.updateStatus('nonexistent', 'APPROVED')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('approve', () => {
    it('should approve a pending intent', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const approvedIntent = createMockIntent({ status: 'APPROVED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(approvedIntent);

      const result = await service.approve('intent-1');

      expect(result.status).toBe('APPROVED');
    });
  });

  describe('reject', () => {
    it('should reject a pending intent', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const rejectedIntent = createMockIntent({ status: 'REJECTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(rejectedIntent);

      const result = await service.reject('intent-1');

      expect(result.status).toBe('REJECTED');
    });
  });

  describe('cancel', () => {
    it('should cancel a pending intent', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const cancelledIntent = createMockIntent({ status: 'CANCELLED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(cancelledIntent);

      const result = await service.cancel('intent-1');

      expect(result.status).toBe('CANCELLED');
    });
  });

  // =============================================================================
  // Intent Execution Tests
  // =============================================================================

  describe('execute', () => {
    // This returns the raw Prisma result structure (what findUnique with includes would return)
    const createIntentWithDetails = (overrides = {}) => ({
      ...createMockIntent({ status: 'APPROVED', ...overrides }),
      actor: { id: 'actor-1', name: 'John Doe', email: 'john@example.com' },
      // Raw Prisma structure with nested node object (not nodeName)
      position: {
        id: 'position-1',
        title: 'Software Engineer',
        status: 'VACANT',
        nodeId: 'node-1',
        currentActorId: null,
        reportsToId: null,
        proxyId: null,
        compPackageId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        node: { id: 'node-1', name: 'Engineering' },
      },
      createdBy: { id: 'actor-1', name: 'John Doe' },
      evaluations: [] as any[],
    });

    beforeEach(() => {
      vi.clearAllMocks();
      mockPrisma = createMockPrisma();
      service = new IntentService(mockPrisma as any);
    });

    it('should throw IntentNotPendingError when intent is not APPROVED', async () => {
      const pendingIntent = createIntentWithDetails({ status: 'PENDING' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);

      await expect(service.execute('intent-1')).rejects.toThrow(IntentNotPendingError);
    });

    it('should execute ASSIGN intent and update actor/position', async () => {
      const assignIntent = createIntentWithDetails({ type: 'ASSIGN' });
      mockPrisma.intent.findUnique.mockResolvedValue(assignIntent);
      mockPrisma.actor.findUnique.mockResolvedValue({
        ...mockActor,
        currentPositionId: null,
      });
      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPosition,
        node: { id: 'node-1', name: 'Engineering' },
      });
      mockPrisma.actor.update.mockResolvedValue({});
      mockPrisma.position.update.mockResolvedValue({});
      mockPrisma.intent.update.mockResolvedValue(createMockIntent({ status: 'EXECUTED' }));

      const result = await service.execute('intent-1');

      expect(result.status).toBe('EXECUTED');
      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: 'actor-1' },
        data: expect.objectContaining({
          currentPositionId: 'position-1',
          status: 'ACTIVE',
        }),
      });
      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: 'position-1' },
        data: expect.objectContaining({
          status: 'OCCUPIED',
          currentActor: { connect: { id: 'actor-1' } },
        }),
      });
    });

    it('should execute TRANSFER intent and update actor positions', async () => {
      const transferIntent = createIntentWithDetails({
        type: 'TRANSFER',
        position: {
          id: 'position-2',
          title: 'Senior Engineer',
          status: 'VACANT',
          nodeId: 'node-1',
          currentActorId: null,
          reportsToId: null,
          proxyId: null,
          compPackageId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          node: { id: 'node-1', name: 'Engineering' },
        },
      });
      const actorWithPosition = {
        ...mockActor,
        currentPositionId: 'position-1',
        currentPosition: { ...mockPosition, id: 'position-1', title: 'Engineer' },
      };

      mockPrisma.intent.findUnique.mockResolvedValue(transferIntent);
      mockPrisma.actor.findUnique.mockResolvedValue(actorWithPosition);
      mockPrisma.position.findUnique
        .mockResolvedValueOnce({ ...mockPosition, id: 'position-1' })
        .mockResolvedValueOnce({ ...mockPosition, id: 'position-2', node: { id: 'node-1', name: 'Engineering' } });
      mockPrisma.actor.update.mockResolvedValue({});
      mockPrisma.position.update.mockResolvedValue({});
      mockPrisma.intent.update.mockResolvedValue(createMockIntent({ status: 'EXECUTED' }));

      const result = await service.execute('intent-1');

      expect(result.status).toBe('EXECUTED');
    });

    it('should execute TERMINATE intent and update actor status', async () => {
      const terminateIntent = createIntentWithDetails({
        type: 'TERMINATE',
        positionId: null,
      });
      const actorWithPosition = {
        ...mockActor,
        currentPositionId: 'position-1',
        currentPosition: { ...mockPosition, id: 'position-1', title: 'Engineer' },
      };

      mockPrisma.intent.findUnique.mockResolvedValue(terminateIntent);
      mockPrisma.actor.findUnique.mockResolvedValue(actorWithPosition);
      mockPrisma.intent.count.mockResolvedValue(0);
      mockPrisma.actor.update.mockResolvedValue({});
      mockPrisma.position.update.mockResolvedValue({});
      mockPrisma.intent.update.mockResolvedValue(createMockIntent({ status: 'EXECUTED' }));

      const result = await service.execute('intent-1');

      expect(result.status).toBe('EXECUTED');
      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: 'actor-1' },
        data: expect.objectContaining({
          currentPositionId: null,
          status: 'TERMINATED',
        }),
      });
    });

    it('should execute UPDATE_COMP intent and update position comp package', async () => {
      const updateCompIntent = createIntentWithDetails({
        type: 'UPDATE_COMP',
        positionId: 'position-1',
        compPackageId: 'comp-1',
      });

      mockPrisma.intent.findUnique.mockResolvedValue(updateCompIntent);
      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPosition,
        node: { id: 'node-1', name: 'Engineering' },
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockCompPackage);
      mockPrisma.position.update.mockResolvedValue({});
      mockPrisma.intent.update.mockResolvedValue(createMockIntent({ status: 'EXECUTED' }));

      const result = await service.execute('intent-1');

      expect(result.status).toBe('EXECUTED');
      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: 'position-1' },
        data: { compPackageId: 'comp-1' },
      });
    });

    it('should throw ValidationError when executing ASSIGN without position', async () => {
      const assignIntentWithoutPosition = createIntentWithDetails({
        type: 'ASSIGN',
        positionId: null,
      });
      mockPrisma.intent.findUnique.mockResolvedValue(assignIntentWithoutPosition);

      await expect(service.execute('intent-1')).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError when executing TRANSFER without position', async () => {
      const transferIntentWithoutPosition = createIntentWithDetails({
        type: 'TRANSFER',
        positionId: null,
      });
      mockPrisma.intent.findUnique.mockResolvedValue(transferIntentWithoutPosition);

      await expect(service.execute('intent-1')).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError when executing UPDATE_COMP without comp package', async () => {
      const updateCompIntentWithoutComp = createIntentWithDetails({
        type: 'UPDATE_COMP',
        positionId: 'position-1',
        compPackageId: null,
      });
      mockPrisma.intent.findUnique.mockResolvedValue(updateCompIntentWithoutComp);

      await expect(service.execute('intent-1')).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when actor not found during execute', async () => {
      const assignIntent = createIntentWithDetails({ type: 'ASSIGN' });
      mockPrisma.intent.findUnique.mockResolvedValue(assignIntent);
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(service.execute('intent-1')).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when position not found during execute', async () => {
      const assignIntent = createIntentWithDetails({ type: 'ASSIGN' });
      mockPrisma.intent.findUnique.mockResolvedValue(assignIntent);
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(service.execute('intent-1')).rejects.toThrow(NotFoundError);
    });
  });

  // =============================================================================
  // Policy Evaluation Tests
  // =============================================================================

  describe('recordPolicyEvaluation', () => {
    it('should record a policy evaluation', async () => {
      mockPrisma.policyEvaluation.create.mockResolvedValue(mockPolicyEvaluation);

      await service.recordPolicyEvaluation('intent-1', {
        policy: 'BudgetPolicy',
        passed: true,
        blocked: false,
        reason: 'Within budget',
      });

      expect(mockPrisma.policyEvaluation.create).toHaveBeenCalledWith({
        data: {
          intentId: 'intent-1',
          policy: 'BudgetPolicy',
          passed: true,
          blocked: false,
          reason: 'Within budget',
        },
      });
    });

    it('should record a blocked policy evaluation', async () => {
      mockPrisma.policyEvaluation.create.mockResolvedValue({
        ...mockPolicyEvaluation,
        blocked: true,
        passed: false,
        reason: 'Budget exceeded',
      });

      await service.recordPolicyEvaluation('intent-1', {
        policy: 'BudgetPolicy',
        passed: false,
        blocked: true,
        reason: 'Budget exceeded',
      });

      expect(mockPrisma.policyEvaluation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          policy: 'BudgetPolicy',
          passed: false,
          blocked: true,
        }),
      });
    });

    it('should record policy evaluation without optional reason', async () => {
      mockPrisma.policyEvaluation.create.mockResolvedValue({
        ...mockPolicyEvaluation,
        reason: null,
      });

      await service.recordPolicyEvaluation('intent-1', {
        policy: 'OrphanPolicy',
        passed: true,
        blocked: false,
      });

      expect(mockPrisma.policyEvaluation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          intentId: 'intent-1',
          policy: 'OrphanPolicy',
          passed: true,
          blocked: false,
          reason: undefined,
        }),
      });
    });
  });

  // =============================================================================
  // Edge Cases and Error Handling
  // =============================================================================

  describe('edge cases', () => {
    it('should handle intents with null positionId', async () => {
      const intentWithoutPosition = createMockIntent({ positionId: null });
      mockPrisma.intent.findUnique.mockResolvedValue(intentWithoutPosition);

      const result = await service.getById('intent-1');

      expect(result.positionId).toBeNull();
    });

    it('should handle intents with null compPackageId', async () => {
      const intentWithoutComp = createMockIntent({ compPackageId: null });
      mockPrisma.intent.findUnique.mockResolvedValue(intentWithoutComp);

      const result = await service.getById('intent-1');

      expect(result.compPackageId).toBeNull();
    });

    it('should handle list with no results', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([]);
      mockPrisma.intent.count.mockResolvedValue(0);

      const result = await service.list({ actorId: 'nonexistent' });

      expect(result.intents).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should calculate correct skip value for pagination', async () => {
      mockPrisma.intent.findMany.mockResolvedValue([mockIntent]);
      mockPrisma.intent.count.mockResolvedValue(50);

      await service.list({ page: 3, limit: 10 });

      expect(mockPrisma.intent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        })
      );
    });
  });

  describe('status transition behavior', () => {
    it('should allow valid transitions from PENDING state', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      const cancelledIntent = createMockIntent({ status: 'CANCELLED' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);
      mockPrisma.intent.update.mockResolvedValue(cancelledIntent);

      // PENDING -> CANCELLED is valid
      const result = await service.cancel('intent-1');
      expect(result.status).toBe('CANCELLED');
    });

    it('should reject invalid transitions from PENDING state', async () => {
      const pendingIntent = createMockIntent({ status: 'PENDING' });
      mockPrisma.intent.findUnique.mockResolvedValue(pendingIntent);

      // PENDING -> EXECUTED is invalid
      await expect(service.updateStatus('intent-1', 'EXECUTED')).rejects.toThrow(
        IntentNotPendingError
      );
    });

    it('should allow valid transitions from APPROVED state', async () => {
      const approvedIntent = createMockIntent({ status: 'APPROVED' });
      const executedIntent = createMockIntent({ status: 'EXECUTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(approvedIntent);
      mockPrisma.intent.update.mockResolvedValue(executedIntent);

      // APPROVED -> EXECUTED is valid (tested through behavior)
      const result = await service.updateStatus('intent-1', 'EXECUTED');
      expect(result.status).toBe('EXECUTED');
    });

    it('should reject transitions from terminal states', async () => {
      const executedIntent = createMockIntent({ status: 'EXECUTED' });
      mockPrisma.intent.findUnique.mockResolvedValue(executedIntent);

      // EXECUTED is terminal - no transitions allowed
      await expect(service.updateStatus('intent-1', 'CANCELLED')).rejects.toThrow(
        IntentNotPendingError
      );
      await expect(service.updateStatus('intent-1', 'APPROVED')).rejects.toThrow(
        IntentNotPendingError
      );
    });
  });
});
