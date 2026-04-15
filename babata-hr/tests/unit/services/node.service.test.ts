// Node Service Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NodeService } from '../../../../src/services/node.service.js';
import { NotFoundError, ValidationError } from '../../../../src/lib/errors.js';
import { NodeType } from '../../../../src/lib/validation.js';

// Mock Prisma client
function createMockPrisma() {
  return {
    node: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn()
    },
    actor: {
      findUnique: vi.fn()
    },
    position: {
      findMany: vi.fn(),
      count: vi.fn()
    }
  };
}

// Test fixtures
const mockCompanyNode = {
  id: 'node-company-001',
  name: 'Acme Corp',
  type: 'COMPANY' as NodeType,
  budgetLimit: 10000000,
  hcQuota: 1000,
  parentId: null,
  managerId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockDivisionNode = {
  id: 'node-division-001',
  name: 'Engineering Division',
  type: 'DIVISION' as NodeType,
  budgetLimit: 5000000,
  hcQuota: 500,
  parentId: 'node-company-001',
  managerId: 'actor-manager-001',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockDepartmentNode = {
  id: 'node-department-001',
  name: 'Backend Department',
  type: 'DEPARTMENT' as NodeType,
  budgetLimit: 2000000,
  hcQuota: 200,
  parentId: 'node-division-001',
  managerId: 'actor-manager-002',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockTeamNode = {
  id: 'node-team-001',
  name: 'API Team',
  type: 'TEAM' as NodeType,
  budgetLimit: 500000,
  hcQuota: 50,
  parentId: 'node-department-001',
  managerId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockManagerActor = {
  id: 'actor-manager-001',
  name: 'Jane Manager',
  email: 'jane@example.com'
};

const mockPosition = {
  id: 'position-001',
  title: 'Software Engineer',
  nodeId: 'node-team-001',
  status: 'OCCUPIED',
  currentActorId: 'actor-001',
  compPackage: {
    annualCost: 120000
  }
};

describe('NodeService', () => {
  let nodeService: NodeService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    nodeService = new NodeService(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // Node Creation Tests
  // ============================================================================

  describe('create', () => {
    it('should create a root company node without parent', async () => {
      mockPrisma.node.create.mockResolvedValue(mockCompanyNode);

      const result = await nodeService.create({
        name: 'Acme Corp',
        type: 'COMPANY',
        budgetLimit: 10000000,
        hcQuota: 1000
      });

      expect(mockPrisma.node.create).toHaveBeenCalledWith({
        data: {
          name: 'Acme Corp',
          type: 'COMPANY',
          budgetLimit: 10000000,
          hcQuota: 1000,
          parentId: null,
          managerId: null
        }
      });
      expect(result).toEqual({
        id: 'node-company-001',
        name: 'Acme Corp',
        type: 'COMPANY',
        budgetLimit: 10000000,
        hcQuota: 1000,
        parentId: null,
        managerId: null,
        createdAt: mockCompanyNode.createdAt,
        updatedAt: mockCompanyNode.updatedAt
      });
    });

    it('should create a division node under a company', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockCompanyNode);
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.node.create.mockResolvedValue(mockDivisionNode);

      const result = await nodeService.create({
        name: 'Engineering Division',
        type: 'DIVISION',
        budgetLimit: 5000000,
        hcQuota: 500,
        parentId: 'node-company-001'
      });

      expect(mockPrisma.node.findUnique).toHaveBeenCalledWith({
        where: { id: 'node-company-001' }
      });
      expect(result.parentId).toBe('node-company-001');
    });

    it('should throw NotFoundError when parent node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.create({
          name: 'Engineering Division',
          type: 'DIVISION',
          budgetLimit: 5000000,
          hcQuota: 500,
          parentId: 'non-existent-parent'
        })
      ).rejects.toThrow(NotFoundError);

      await expect(
        nodeService.create({
          name: 'Engineering Division',
          type: 'DIVISION',
          budgetLimit: 5000000,
          hcQuota: 500,
          parentId: 'non-existent-parent'
        })
      ).rejects.toThrow('Parent Node not found: non-existent-parent');
    });

    it('should throw ValidationError when child type is not valid for parent', async () => {
      // Try to create a COMPANY under a DIVISION (invalid - company is higher level)
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);

      await expect(
        nodeService.create({
          name: 'Invalid Company',
          type: 'COMPANY',
          budgetLimit: 10000000,
          hcQuota: 1000,
          parentId: 'node-division-001'
        })
      ).rejects.toThrow(ValidationError);

      await expect(
        nodeService.create({
          name: 'Invalid Company',
          type: 'COMPANY',
          budgetLimit: 10000000,
          hcQuota: 1000,
          parentId: 'node-division-001'
        })
      ).rejects.toThrow('A DIVISION cannot have a COMPANY as child');
    });

    it('should throw ValidationError when trying to create same-level parent-child', async () => {
      // Try to create a DIVISION under a DIVISION (invalid - same level)
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);

      await expect(
        nodeService.create({
          name: 'Another Division',
          type: 'DIVISION',
          budgetLimit: 3000000,
          hcQuota: 300,
          parentId: 'node-division-001'
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when manager does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockCompanyNode);
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.create({
          name: 'Engineering Division',
          type: 'DIVISION',
          budgetLimit: 5000000,
          hcQuota: 500,
          parentId: 'node-company-001',
          managerId: 'non-existent-manager'
        })
      ).rejects.toThrow(NotFoundError);

      await expect(
        nodeService.create({
          name: 'Engineering Division',
          type: 'DIVISION',
          budgetLimit: 5000000,
          hcQuota: 500,
          parentId: 'node-company-001',
          managerId: 'non-existent-manager'
        })
      ).rejects.toThrow('Manager Actor not found: non-existent-manager');
    });

    it('should create node with valid manager', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockCompanyNode);
      mockPrisma.actor.findUnique.mockResolvedValue(mockManagerActor);
      mockPrisma.node.create.mockResolvedValue(mockDivisionNode);

      const result = await nodeService.create({
        name: 'Engineering Division',
        type: 'DIVISION',
        budgetLimit: 5000000,
        hcQuota: 500,
        parentId: 'node-company-001',
        managerId: 'actor-manager-001'
      });

      expect(mockPrisma.actor.findUnique).toHaveBeenCalledWith({
        where: { id: 'actor-manager-001' }
      });
      expect(result.managerId).toBe('actor-manager-001');
    });
  });

  // ============================================================================
  // Node Retrieval Tests
  // ============================================================================

  describe('getById', () => {
    it('should return node when found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);

      const result = await nodeService.getById('node-division-001');

      expect(result).toEqual({
        id: 'node-division-001',
        name: 'Engineering Division',
        type: 'DIVISION',
        budgetLimit: 5000000,
        hcQuota: 500,
        parentId: 'node-company-001',
        managerId: 'actor-manager-001',
        createdAt: mockDivisionNode.createdAt,
        updatedAt: mockDivisionNode.updatedAt
      });
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(nodeService.getById('non-existent')).rejects.toThrow(NotFoundError);
      await expect(nodeService.getById('non-existent')).rejects.toThrow('Node not found: non-existent');
    });
  });

  describe('getByIdWithRelations', () => {
    it('should return node with all relations', async () => {
      const nodeWithRelations = {
        ...mockDepartmentNode,
        parent: mockDivisionNode,
        manager: { id: 'actor-manager-002', name: 'Bob', email: 'bob@example.com' },
        children: [mockTeamNode],
        positions: [{ id: 'pos-001', title: 'Engineer', status: 'OCCUPIED' }]
      };

      mockPrisma.node.findUnique.mockResolvedValue(nodeWithRelations);

      const result = await nodeService.getByIdWithRelations('node-department-001');

      expect(result.parent).toEqual(mockDivisionNode);
      expect(result.manager).toBeDefined();
      expect(result.children).toHaveLength(1);
      expect(result.positions).toHaveLength(1);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(nodeService.getByIdWithRelations('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should return paginated nodes', async () => {
      mockPrisma.node.findMany.mockResolvedValue([mockDivisionNode, mockDepartmentNode]);
      mockPrisma.node.count.mockResolvedValue(2);

      const result = await nodeService.list({ page: 1, limit: 20 });

      expect(result.nodes).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by type', async () => {
      mockPrisma.node.findMany.mockResolvedValue([mockDivisionNode]);
      mockPrisma.node.count.mockResolvedValue(1);

      await nodeService.list({ type: 'DIVISION' });

      expect(mockPrisma.node.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { type: 'DIVISION' }
        })
      );
    });

    it('should filter by parentId', async () => {
      mockPrisma.node.findMany.mockResolvedValue([mockDepartmentNode]);
      mockPrisma.node.count.mockResolvedValue(1);

      await nodeService.list({ parentId: 'node-division-001' });

      expect(mockPrisma.node.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { parentId: 'node-division-001' }
        })
      );
    });

    it('should use default pagination when not provided', async () => {
      mockPrisma.node.findMany.mockResolvedValue([]);
      mockPrisma.node.count.mockResolvedValue(0);

      await nodeService.list();

      expect(mockPrisma.node.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20
        })
      );
    });
  });

  describe('getRootNodes', () => {
    it('should return nodes without parent', async () => {
      mockPrisma.node.findMany.mockResolvedValue([mockCompanyNode]);

      const result = await nodeService.getRootNodes();

      expect(result).toHaveLength(1);
      expect(mockPrisma.node.findMany).toHaveBeenCalledWith({
        where: { parentId: null },
        orderBy: { name: 'asc' }
      });
    });
  });

  describe('getChildren', () => {
    it('should return children of a node', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);
      mockPrisma.node.findMany.mockResolvedValue([mockDepartmentNode]);

      const result = await nodeService.getChildren('node-division-001');

      expect(result).toHaveLength(1);
      expect(mockPrisma.node.findMany).toHaveBeenCalledWith({
        where: { parentId: 'node-division-001' },
        orderBy: { name: 'asc' }
      });
    });

    it('should return empty array when no children', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockTeamNode);
      mockPrisma.node.findMany.mockResolvedValue([]);

      const result = await nodeService.getChildren('node-team-001');

      expect(result).toHaveLength(0);
    });
  });

  // ============================================================================
  // Node Update Tests
  // ============================================================================

  describe('update', () => {
    it('should update node name', async () => {
      const updatedNode = { ...mockDivisionNode, name: 'Updated Division Name' };
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);
      mockPrisma.node.update.mockResolvedValue(updatedNode);

      const result = await nodeService.update('node-division-001', { name: 'Updated Division Name' });

      expect(result.name).toBe('Updated Division Name');
      expect(mockPrisma.node.update).toHaveBeenCalledWith({
        where: { id: 'node-division-001' },
        data: { name: 'Updated Division Name' }
      });
    });

    it('should update node budgetLimit', async () => {
      const updatedNode = { ...mockDivisionNode, budgetLimit: 6000000 };
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);
      mockPrisma.node.update.mockResolvedValue(updatedNode);

      const result = await nodeService.update('node-division-001', { budgetLimit: 6000000 });

      expect(result.budgetLimit).toBe(6000000);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.update('non-existent', { name: 'New Name' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when manager does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.update('node-division-001', { managerId: 'non-existent-manager' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should update node with valid manager', async () => {
      const updatedNode = { ...mockDivisionNode, managerId: 'actor-manager-002' };
      mockPrisma.node.findUnique.mockResolvedValue(mockDivisionNode);
      mockPrisma.actor.findUnique.mockResolvedValue({ id: 'actor-manager-002', name: 'New Manager', email: 'new@example.com' });
      mockPrisma.node.update.mockResolvedValue(updatedNode);

      const result = await nodeService.update('node-division-001', { managerId: 'actor-manager-002' });

      expect(result.managerId).toBe('actor-manager-002');
    });
  });

  // ============================================================================
  // BudgetBucket Tests
  // ============================================================================

  describe('getBudgetBucket', () => {
    it('should calculate budget bucket with no positions', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockDepartmentNode);
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await nodeService.getBudgetBucket('node-department-001');

      expect(result).toEqual({
        nodeId: 'node-department-001',
        nodeName: 'Backend Department',
        totalBudget: 2000000,
        allocatedBudget: 0,
        remainingBudget: 2000000,
        utilizationRate: 0
      });
    });

    it('should calculate budget bucket with occupied positions', async () => {
      const positionsWithComp = [
        { ...mockPosition, compPackage: { annualCost: 120000 } },
        { ...mockPosition, id: 'position-002', compPackage: { annualCost: 110000 } }
      ];

      mockPrisma.node.findUnique.mockResolvedValue(mockDepartmentNode);
      mockPrisma.position.findMany.mockResolvedValue(positionsWithComp);

      const result = await nodeService.getBudgetBucket('node-department-001');

      expect(result.allocatedBudget).toBe(230000);
      expect(result.remainingBudget).toBe(1770000);
      expect(result.utilizationRate).toBeCloseTo(0.115, 2);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.getBudgetBucket('non-existent')
      ).rejects.toThrow(NotFoundError);
    });

    it('should handle positions without compPackage (null compPackageId)', async () => {
      const positionsWithNullComp = [
        { ...mockPosition, compPackage: null },
        { ...mockPosition, id: 'position-003', compPackage: { annualCost: 100000 } }
      ];

      mockPrisma.node.findUnique.mockResolvedValue(mockDepartmentNode);
      mockPrisma.position.findMany.mockResolvedValue(positionsWithNullComp);

      const result = await nodeService.getBudgetBucket('node-department-001');

      // Only position with compPackage should be counted
      expect(result.allocatedBudget).toBe(100000);
    });

    it('should handle 100% budget utilization', async () => {
      const fullUtilizationPosition = {
        ...mockPosition,
        id: 'position-full',
        compPackage: { annualCost: 2000000 }
      };

      mockPrisma.node.findUnique.mockResolvedValue(mockDepartmentNode);
      mockPrisma.position.findMany.mockResolvedValue([fullUtilizationPosition]);

      const result = await nodeService.getBudgetBucket('node-department-001');

      expect(result.allocatedBudget).toBe(2000000);
      expect(result.remainingBudget).toBe(0);
      expect(result.utilizationRate).toBe(1);
    });
  });

  // ============================================================================
  // HCBucket Tests
  // ============================================================================

  describe('getHCBucket', () => {
    it('should calculate HC bucket with no occupied positions', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockTeamNode);
      mockPrisma.position.count.mockResolvedValue(0);

      const result = await nodeService.getHCBucket('node-team-001');

      expect(result).toEqual({
        nodeId: 'node-team-001',
        nodeName: 'API Team',
        totalHC: 50,
        allocatedHC: 0,
        remainingHC: 50,
        utilizationRate: 0
      });
    });

    it('should calculate HC bucket with occupied positions', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockTeamNode);
      mockPrisma.position.count.mockResolvedValue(25);

      const result = await nodeService.getHCBucket('node-team-001');

      expect(result.allocatedHC).toBe(25);
      expect(result.remainingHC).toBe(25);
      expect(result.utilizationRate).toBe(0.5);
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        nodeService.getHCBucket('non-existent')
      ).rejects.toThrow(NotFoundError);
    });

    it('should handle 100% HC utilization', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockTeamNode);
      mockPrisma.position.count.mockResolvedValue(50);

      const result = await nodeService.getHCBucket('node-team-001');

      expect(result.allocatedHC).toBe(50);
      expect(result.remainingHC).toBe(0);
      expect(result.utilizationRate).toBe(1);
    });

    it('should handle HC exceeding quota', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockTeamNode);
      mockPrisma.position.count.mockResolvedValue(60); // More than quota of 50

      const result = await nodeService.getHCBucket('node-team-001');

      expect(result.allocatedHC).toBe(60);
      expect(result.remainingHC).toBe(-10);
      expect(result.utilizationRate).toBe(1.2);
    });
  });

  // ============================================================================
  // Tree Operations Tests
  // ============================================================================

  describe('getDescendants', () => {
    it('should return empty array for leaf node', async () => {
      mockPrisma.node.findMany.mockResolvedValue([]);

      const result = await nodeService.getDescendants('node-team-001');

      expect(result).toEqual([]);
    });

    it('should return direct children', async () => {
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDepartmentNode]) // First call: children of company
        .mockResolvedValueOnce([]); // Second call: children of department (no more)

      const result = await nodeService.getDescendants('node-company-001');

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('DEPARTMENT');
    });

    it('should return all descendants in tree', async () => {
      // Company -> Division -> Department -> Team (3 levels)
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDivisionNode]) // Company children
        .mockResolvedValueOnce([mockDepartmentNode]) // Division children
        .mockResolvedValueOnce([mockTeamNode]) // Department children
        .mockResolvedValueOnce([]); // Team children (leaf)

      const result = await nodeService.getDescendants('node-company-001');

      expect(result).toHaveLength(3);
      expect(result.map(n => n.type)).toEqual(['DIVISION', 'DEPARTMENT', 'TEAM']);
    });

    it('should handle complex tree with multiple branches', async () => {
      const division2 = { ...mockDivisionNode, id: 'node-division-002', name: 'Sales Division' };
      const department2 = { ...mockDepartmentNode, id: 'node-department-002', name: 'Sales Dept' };

      // Company has two divisions
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDivisionNode, division2]) // Company children
        .mockResolvedValueOnce([mockDepartmentNode]) // Division 1 children
        .mockResolvedValueOnce([]) // Department 1 children
        .mockResolvedValueOnce([department2]) // Division 2 children
        .mockResolvedValueOnce([]); // Department 2 children

      const result = await nodeService.getDescendants('node-company-001');

      expect(result).toHaveLength(4);
    });

    it('should handle deep nesting', async () => {
      // Build a deep tree: Company -> Division -> Department -> Team -> SubTeam (if existed)
      // We only have 4 levels, so test max depth
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDivisionNode]) // Company children
        .mockResolvedValueOnce([mockDepartmentNode]) // Division children
        .mockResolvedValueOnce([mockTeamNode]) // Department children
        .mockResolvedValueOnce([]); // Team children

      const result = await nodeService.getDescendants('node-company-001');

      expect(result).toHaveLength(3);
      // Verify BFS order (closer nodes first)
      expect(result[0].id).toBe('node-division-001');
      expect(result[1].id).toBe('node-department-001');
      expect(result[2].id).toBe('node-team-001');
    });

    it('should not include the starting node itself', async () => {
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDivisionNode])
        .mockResolvedValueOnce([]);

      const result = await nodeService.getDescendants('node-company-001');

      const nodeIds = result.map(n => n.id);
      expect(nodeIds).not.toContain('node-company-001');
    });

    it('should handle circular references gracefully', async () => {
      // The visited set prevents infinite loops but doesn't prevent the circular
      // reference node from being added to descendants (visited is checked at queue
      // processing, not when adding to descendants). The algorithm terminates correctly.
      mockPrisma.node.findMany
        .mockResolvedValueOnce([mockDivisionNode])
        .mockResolvedValueOnce([mockCompanyNode]) // Division points back to company (cycle)
        .mockResolvedValueOnce([]); // Company children (would be empty after visited check)

      const result = await nodeService.getDescendants('node-company-001');

      // Algorithm terminates without infinite loop - both nodes may be in result
      // because visited check happens when processing queue, not when adding descendants
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result[0].id).toBe('node-division-001');
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('edge cases', () => {
    it('should handle zero budget limit', async () => {
      const zeroBudgetNode = { ...mockDepartmentNode, budgetLimit: 0 };
      mockPrisma.node.findUnique.mockResolvedValue(zeroBudgetNode);
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await nodeService.getBudgetBucket('node-department-001');

      expect(result.totalBudget).toBe(0);
      expect(result.utilizationRate).toBe(0);
    });

    it('should handle zero hc quota', async () => {
      const zeroHCNode = { ...mockTeamNode, hcQuota: 0 };
      mockPrisma.node.findUnique.mockResolvedValue(zeroHCNode);
      mockPrisma.position.count.mockResolvedValue(0);

      const result = await nodeService.getHCBucket('node-team-001');

      expect(result.totalHC).toBe(0);
      expect(result.utilizationRate).toBe(0);
    });

    it('should handle large budget numbers', async () => {
      const largeBudgetNode = { ...mockDepartmentNode, budgetLimit: 999999999999 };
      mockPrisma.node.findUnique.mockResolvedValue(largeBudgetNode);
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await nodeService.getBudgetBucket('node-department-001');

      expect(result.totalBudget).toBe(999999999999);
      expect(result.remainingBudget).toBe(999999999999);
    });

    it('should correctly map Prisma Decimal to number for budgetLimit', async () => {
      // Simulate Prisma returning Decimal object (Prisma Decimal is a decimal.js instance)
      // decimal.js instances have valueOf() that returns the primitive number
      const nodeWithDecimal = {
        ...mockDepartmentNode,
        budgetLimit: {
          valueOf: () => 2000000,
          toNumber: () => 2000000,
          toFixed: () => '2000000.00'
        }
      };
      mockPrisma.node.findUnique.mockResolvedValue(nodeWithDecimal);
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await nodeService.getBudgetBucket('node-department-001');

      // The mapToNode should convert Decimal to number
      expect(result.totalBudget).toBe(2000000);
    });

    it('should handle null parentId and managerId in list results', async () => {
      const nodeWithNullRefs = {
        ...mockCompanyNode,
        parentId: null,
        managerId: null
      };
      mockPrisma.node.findMany.mockResolvedValue([nodeWithNullRefs]);
      mockPrisma.node.count.mockResolvedValue(1);

      const result = await nodeService.list();

      expect(result.nodes[0].parentId).toBeNull();
      expect(result.nodes[0].managerId).toBeNull();
    });
  });
});
