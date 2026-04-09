// Budget Policy Tests - Expanded
// Tests for budget overflow detection

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { BudgetPolicy } from '../../../src/policies/budget.policy';
import { NotFoundError, BudgetExceededError } from '../../../src/lib/errors';

// Mock Prisma client
function createMockPrisma() {
  return {
    position: {
      findUnique: vi.fn(),
      aggregate: vi.fn(),
    },
    compPackage: {
      findUnique: vi.fn(),
    },
    node: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    actor: {
      findUnique: vi.fn(),
    },
  };
}

// Test fixtures - use functions to avoid hoisting issues
const createMockNode = () => ({
  id: 'node-1',
  name: 'Engineering',
  budgetLimit: 100000,
  children: [],
});

const createMockNodeWithChildren = () => ({
  id: 'node-1',
  name: 'Engineering',
  budgetLimit: 100000,
  children: [
    { id: 'child-1', name: 'Frontend', budgetLimit: 50000 },
    { id: 'child-2', name: 'Backend', budgetLimit: 50000 },
  ],
});

const createMockPosition = () => ({
  id: 'position-1',
  title: 'Software Engineer',
  nodeId: 'node-1',
  status: 'VACANT',
  currentActorId: null,
  compPackageId: 'comp-1',
});

const createMockCompPackage = () => ({
  id: 'comp-1',
  name: 'Standard Package',
  annualCost: 80000,
});

const createMockCompPackageExpensive = () => ({
  id: 'comp-2',
  name: 'Premium Package',
  annualCost: 120000,
});

const createMockActor = () => ({
  id: 'actor-1',
  name: 'John Doe',
  currentPositionId: 'position-1',
  currentPosition: createMockPosition(),
});

describe('BudgetPolicy', () => {
  let policy: BudgetPolicy;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    policy = new BudgetPolicy(mockPrisma as unknown as PrismaClient);
    vi.clearAllMocks();
  });

  // ============================================================================
  // evaluateCompPackageLink Tests
  // ============================================================================

  describe('evaluateCompPackageLink', () => {
    it('should pass when new package is within budget', async () => {
      // position has no existing compPackage (compPackageId: null)
      // new package comp-1 costs 80000
      // oldCompCost = 0, deltaCost = 80000 - 0 = 80000
      // currentAllocated = 20000, projectedAllocated = 100000 = 100% of budget
      const mockPos = { ...createMockPosition(), compPackageId: null };
      const mockPkg = createMockCompPackage();
      const mockNd = createMockNode();

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 20000 } },
      });

      const result = await policy.evaluateCompPackageLink('position-1', 'comp-1');

      expect(result.policy).toBe('BUDGET_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.reason).toBe('Compensation package is within budget');
      expect(result.details?.currentUtilization).toBe('20.00%');
      expect(result.details?.projectedUtilization).toBe('100.00%');
    });

    it('should block when new package would exceed budget', async () => {
      // position has compPackageId: 'comp-1' (cost 80000)
      // new package comp-2 costs 120000
      // oldCompCost = 80000, deltaCost = 120000 - 80000 = 40000
      // currentAllocated = 90000, projectedAllocated = 130000 > 100000 limit
      const mockPos = createMockPosition(); // compPackageId: 'comp-1'
      const mockPkgExpensive = createMockCompPackageExpensive(); // cost 120000
      const mockPkgStandard = createMockCompPackage(); // cost 80000
      const mockNd = createMockNode(); // budgetLimit: 100000

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      // Return different packages based on which id is requested
      mockPrisma.compPackage.findUnique.mockImplementation((args: any) => {
        if (args.where.id === 'comp-1') return Promise.resolve(mockPkgStandard);
        if (args.where.id === 'comp-2') return Promise.resolve(mockPkgExpensive);
        return Promise.resolve(null);
      });
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 90000 } },
      });

      const result = await policy.evaluateCompPackageLink('position-1', 'comp-2');

      expect(result.policy).toBe('BUDGET_POLICY');
      expect(result.passed).toBe(false);
      expect(result.blocked).toBe(true);
      expect(result.reason).toContain('exceed the node budget');
      expect(result.details?.excessAmount).toBe(40000);
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(
        policy.evaluateCompPackageLink('nonexistent', 'comp-1')
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when compPackage does not exist', async () => {
      const mockPos = createMockPosition();
      const mockNd = createMockNode();

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      await expect(
        policy.evaluateCompPackageLink('position-1', 'nonexistent')
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      const mockPos = createMockPosition();
      const mockPkg = createMockCompPackage();

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        nodeId: 'nonexistent',
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        policy.evaluateCompPackageLink('position-1', 'comp-1')
      ).rejects.toThrow(NotFoundError);
    });

    it('should handle position without existing compPackage', async () => {
      const mockPos = { ...createMockPosition(), compPackageId: null };
      const mockPkg = createMockCompPackage();
      const mockNd = createMockNode();

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: null },
      });

      const result = await policy.evaluateCompPackageLink('position-1', 'comp-1');

      expect(result.passed).toBe(true);
      expect(result.details?.projectedUtilization).toBe('80.00%');
    });

    it('should calculate delta correctly when replacing existing package', async () => {
      // position has compPackageId: 'comp-1' (cost 80000)
      // new package comp-2 costs 120000
      // oldCompCost = 80000, deltaCost = 120000 - 80000 = 40000
      // currentAllocated = 80000, projectedAllocated = 120000 > 100000 limit
      const mockPos = { ...createMockPosition(), compPackageId: 'comp-1' };
      const mockPkgExpensive = createMockCompPackageExpensive(); // cost 120000
      const mockPkgStandard = createMockCompPackage(); // cost 80000
      const mockNd = createMockNode(); // budgetLimit: 100000

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      // Return different packages based on which id is requested
      mockPrisma.compPackage.findUnique.mockImplementation((args: any) => {
        if (args.where.id === 'comp-1') return Promise.resolve(mockPkgStandard);
        if (args.where.id === 'comp-2') return Promise.resolve(mockPkgExpensive);
        return Promise.resolve(null);
      });
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 80000 } },
      });

      const result = await policy.evaluateCompPackageLink('position-1', 'comp-2');

      expect(result.blocked).toBe(true);
      expect(result.details?.excessAmount).toBe(40000);
    });

    it('should handle zero budget limit node', async () => {
      const mockPos = createMockPosition();
      const mockPkg = createMockCompPackage();
      const zeroBudgetNode = { ...createMockNode(), budgetLimit: 0 };

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: zeroBudgetNode,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(zeroBudgetNode);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 0 } },
      });

      const result = await policy.evaluateCompPackageLink('position-1', 'comp-1');

      expect(result.passed).toBe(true);
      expect(result.details?.currentUtilization).toBe('0%');
      expect(result.details?.projectedUtilization).toBe('0%');
    });

    it('should include context in evaluation', async () => {
      const mockPos = createMockPosition();
      const mockPkg = createMockCompPackage();
      const mockNd = createMockNode();

      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 20000 } },
      });

      const context = { intentId: 'intent-1', actorId: 'actor-1' };
      const result = await policy.evaluateCompPackageLink('position-1', 'comp-1', context);

      expect(result.policy).toBe('BUDGET_POLICY');
    });
  });

  // ============================================================================
  // evaluateCompensationUpdate Tests
  // ============================================================================

  describe('evaluateCompensationUpdate', () => {
    it('should pass when actor has no position', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue({
        id: 'actor-1',
        name: 'John Doe',
        currentPositionId: null,
      });

      const result = await policy.evaluateCompensationUpdate('actor-1', 'comp-package-1');

      expect(result.policy).toBe('BUDGET_POLICY');
      expect(result.passed).toBe(true);
      expect(result.reason).toBe('Actor has no position, budget policy not applicable');
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        policy.evaluateCompensationUpdate('nonexistent', 'comp-package-1')
      ).rejects.toThrow(NotFoundError);
    });

    it('should delegate to evaluateCompPackageLink with actor position', async () => {
      const mockPos = createMockPosition();
      const mockPkg = createMockCompPackage();
      const mockNd = createMockNode();

      mockPrisma.actor.findUnique.mockResolvedValue({
        ...createMockActor(),
        currentPosition: {
          ...mockPos,
          node: mockNd,
        },
      });
      // evaluateCompPackageLink calls position.findUnique first
      mockPrisma.position.findUnique.mockResolvedValue({
        ...mockPos,
        node: mockNd,
      });
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockPkg);
      mockPrisma.node.findUnique.mockResolvedValue(mockNd);
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 20000 } },
      });

      const result = await policy.evaluateCompensationUpdate('actor-1', 'comp-1');

      expect(result.passed).toBe(true);
    });

    it('should pass when actor has no currentPositionId but has position in db', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue({
        id: 'actor-1',
        name: 'John Doe',
        currentPositionId: null,
        currentPosition: null,
      });

      const result = await policy.evaluateCompensationUpdate('actor-1', 'comp-1');

      expect(result.passed).toBe(true);
      expect(result.reason).toBe('Actor has no position, budget policy not applicable');
    });
  });

  // ============================================================================
  // getBudgetUtilization Tests
  // ============================================================================

  describe('getBudgetUtilization', () => {
    it('should return correct utilization metrics', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 60000 } },
      });

      const result = await policy.getBudgetUtilization('node-1');

      expect(result.nodeId).toBe('node-1');
      expect(result.nodeName).toBe('Engineering');
      expect(result.budgetLimit).toBe(100000);
      expect(result.allocatedBudget).toBe(60000);
      expect(result.remainingBudget).toBe(40000);
      expect(result.utilizationRate).toBe(0.6);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(policy.getBudgetUtilization('nonexistent')).rejects.toThrow(NotFoundError);
    });

    it('should handle zero budget limit', async () => {
      mockPrisma.node.findUnique.mockResolvedValue({
        id: 'node-1',
        name: 'New Department',
        budgetLimit: 0,
        children: [],
      });
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: null },
      });

      const result = await policy.getBudgetUtilization('node-1');

      expect(result.utilizationRate).toBe(0);
      expect(result.remainingBudget).toBe(0);
    });

    it('should handle null compPackage costs', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: null },
      });

      const result = await policy.getBudgetUtilization('node-1');

      expect(result.allocatedBudget).toBe(0);
      expect(result.remainingBudget).toBe(100000);
      expect(result.utilizationRate).toBe(0);
    });

    it('should round allocated budget to 2 decimal places', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 33333.333 } },
      });

      const result = await policy.getBudgetUtilization('node-1');

      expect(result.allocatedBudget).toBe(33333.33);
    });

    it('should calculate remaining budget correctly with decimals', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 66666.666 } },
      });

      const result = await policy.getBudgetUtilization('node-1');

      expect(result.remainingBudget).toBe(33333.33);
    });
  });

  // ============================================================================
  // hasSufficientBudget Tests
  // ============================================================================

  describe('hasSufficientBudget', () => {
    it('should return true when remaining budget is sufficient', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 30000 } },
      });

      const result = await policy.hasSufficientBudget('node-1', 20000);

      expect(result).toBe(true);
    });

    it('should return false when remaining budget is insufficient', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 90000 } },
      });

      const result = await policy.hasSufficientBudget('node-1', 20000);

      expect(result).toBe(false);
    });

    it('should return true when remaining budget equals additional cost', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 50000 } },
      });

      const result = await policy.hasSufficientBudget('node-1', 50000);

      expect(result).toBe(true);
    });

    it('should return true when additional cost is zero', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(createMockNode());
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 100000 } },
      });

      const result = await policy.hasSufficientBudget('node-1', 0);

      expect(result).toBe(true);
    });
  });

  // ============================================================================
  // calculateNodeAllocatedBudget Tests (private method)
  // ============================================================================

  describe('calculateNodeAllocatedBudget', () => {
    it('should return 0 when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const result = await (policy as any).calculateNodeAllocatedBudget('nonexistent');

      expect(result).toBe(0);
    });

    it('should calculate cost for node with positions', async () => {
      mockPrisma.node.findUnique.mockResolvedValue({
        id: 'node-1',
        name: 'Parent',
        children: [],
      });
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: { annualCost: 50000 } },
      });

      const result = await (policy as any).calculateNodeAllocatedBudget('node-1');

      expect(result).toBe(50000);
    });

    it('should return 0 when no positions have comp packages', async () => {
      mockPrisma.node.findUnique.mockResolvedValue({
        id: 'node-1',
        name: 'Empty Node',
        children: [],
      });
      mockPrisma.position.aggregate.mockResolvedValue({
        _sum: { compPackage: null },
      });

      const result = await (policy as any).calculateNodeAllocatedBudget('node-1');

      expect(result).toBe(0);
    });

    it('should recursively calculate child node costs', async () => {
      const childNode = { id: 'child-1', name: 'Child', budgetLimit: 50000, children: [] };

      mockPrisma.node.findUnique.mockImplementation(async (args: any) => {
        if (args.where.id === 'parent-1') {
          return { id: 'parent-1', name: 'Parent', children: [childNode] };
        }
        return { id: 'child-1', name: 'Child', children: [] };
      });

      mockPrisma.position.aggregate.mockImplementation(async (args: any) => {
        if (args.where.nodeId === 'parent-1') {
          return { _sum: { compPackage: { annualCost: 30000 } } };
        }
        return { _sum: { compPackage: { annualCost: 20000 } } };
      });

      const result = await (policy as any).calculateNodeAllocatedBudget('parent-1');

      expect(result).toBe(50000);
    });
  });

  // ============================================================================
  // getCompPackageAnnualCost Tests (private method)
  // ============================================================================

  describe('getCompPackageAnnualCost', () => {
    it('should return annual cost of comp package', async () => {
      mockPrisma.compPackage.findUnique.mockResolvedValue(createMockCompPackage());

      const result = await (policy as any).getCompPackageAnnualCost('comp-1');

      expect(result).toBe(80000);
    });

    it('should return 0 when comp package not found', async () => {
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      const result = await (policy as any).getCompPackageAnnualCost('nonexistent');

      expect(result).toBe(0);
    });

    it('should handle Decimal type from Prisma', async () => {
      mockPrisma.compPackage.findUnique.mockResolvedValue({
        id: 'comp-1',
        annualCost: { toString: () => '95000', valueOf: () => 95000 },
      });

      const result = await (policy as any).getCompPackageAnnualCost('comp-1');

      expect(result).toBe(95000);
    });
  });
});
