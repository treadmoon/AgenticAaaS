// Position Service Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PositionService } from '../../../src/services/position.service.js';
import { NotFoundError, ValidationError } from '../../../src/lib/errors.js';
import { PositionStatus } from '../../../src/lib/validation.js';

// Mock Prisma client factory
function createMockPrisma() {
  return {
    position: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn()
    },
    node: {
      findUnique: vi.fn()
    },
    compPackage: {
      findUnique: vi.fn()
    }
  };
}

// Test fixtures
const mockNode = {
  id: '770e8400-e29b-41d4-a716-446655440000',
  name: 'Engineering',
  type: 'DEPARTMENT' as const,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockPosition = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Software Engineer',
  nodeId: '770e8400-e29b-41d4-a716-446655440000',
  reportsToId: null as string | null,
  proxyId: null as string | null,
  compPackageId: null as string | null,
  status: 'VACANT' as PositionStatus,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockPositionOccupied = {
  ...mockPosition,
  id: '550e8400-e29b-41d4-a716-446655440001',
  status: 'OCCUPIED' as PositionStatus,
};

const mockParentPosition = {
  ...mockPosition,
  id: '550e8400-e29b-41d4-a716-446655440002',
  title: 'Engineering Manager',
  reportsToId: null
};

const mockChildPosition = {
  ...mockPosition,
  id: '550e8400-e29b-41d4-a716-446655440003',
  title: 'Junior Software Engineer',
  reportsToId: '550e8400-e29b-41d4-a716-446655440002'
};

const mockCompPackage = {
  id: '880e8400-e29b-41d4-a716-446655440000',
  name: 'Senior Engineer Package',
  annualCost: 150000,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

describe('PositionService', () => {
  let positionService: PositionService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    positionService = new PositionService(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // Position Creation Tests
  // ============================================================================

  describe('create', () => {
    it('should create a new position with default VACANT status', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockNode);
      mockPrisma.position.create.mockResolvedValue(mockPosition);

      const result = await positionService.create({
        title: 'Software Engineer',
        nodeId: '770e8400-e29b-41d4-a716-446655440000'
      });

      expect(mockPrisma.node.findUnique).toHaveBeenCalledWith({
        where: { id: '770e8400-e29b-41d4-a716-446655440000' }
      });
      expect(mockPrisma.position.create).toHaveBeenCalledWith({
        data: {
          title: 'Software Engineer',
          nodeId: '770e8400-e29b-41d4-a716-446655440000',
          reportsToId: null,
          proxyId: null,
          compPackageId: null,
          status: 'VACANT'
        }
      });
      expect(result).toEqual({
        id: mockPosition.id,
        title: mockPosition.title,
        nodeId: mockPosition.nodeId,
        reportsToId: null,
        proxyId: null,
        compPackageId: null,
        status: 'VACANT',
        createdAt: mockPosition.createdAt,
        updatedAt: mockPosition.updatedAt
      });
    });

    it('should create position with reportsToId when parent exists', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockParentPosition);
      mockPrisma.node.findUnique.mockResolvedValue(mockNode);
      mockPrisma.position.create.mockResolvedValue({
        ...mockPosition,
        reportsToId: mockParentPosition.id
      });

      const result = await positionService.create({
        title: 'Software Engineer',
        nodeId: '770e8400-e29b-41d4-a716-446655440000',
        reportsToId: '550e8400-e29b-41d4-a716-446655440002'
      });

      expect(mockPrisma.position.findUnique).toHaveBeenCalledWith({
        where: { id: '550e8400-e29b-41d4-a716-446655440002' }
      });
      expect(result.reportsToId).toBe('550e8400-e29b-41d4-a716-446655440002');
    });

    it('should throw NotFoundError when parent position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);
      mockPrisma.node.findUnique.mockResolvedValue(mockNode);

      await expect(
        positionService.create({
          title: 'Software Engineer',
          nodeId: '770e8400-e29b-41d4-a716-446655440000',
          reportsToId: 'non-existent-parent-id'
        })
      ).rejects.toThrow(NotFoundError);

      await expect(
        positionService.create({
          title: 'Software Engineer',
          nodeId: '770e8400-e29b-41d4-a716-446655440000',
          reportsToId: 'non-existent-parent-id'
        })
      ).rejects.toThrow('Parent Position not found: non-existent-parent-id');
    });

    it('should throw NotFoundError when node does not exist', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      await expect(
        positionService.create({
          title: 'Software Engineer',
          nodeId: 'non-existent-node-id'
        })
      ).rejects.toThrow(NotFoundError);

      await expect(
        positionService.create({
          title: 'Software Engineer',
          nodeId: 'non-existent-node-id'
        })
      ).rejects.toThrow('Node not found: non-existent-node-id');
    });

    it('should create position with provided status', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockNode);
      const occupiedPosition = { ...mockPosition, status: 'OCCUPIED' as PositionStatus };
      mockPrisma.position.create.mockResolvedValue(occupiedPosition);

      const result = await positionService.create({
        title: 'Software Engineer',
        nodeId: '770e8400-e29b-41d4-a716-446655440000',
        status: 'OCCUPIED'
      });

      expect(mockPrisma.position.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'OCCUPIED'
          })
        })
      );
      expect(result.status).toBe('OCCUPIED');
    });

    it('should create position with proxyId and compPackageId', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(mockNode);
      const positionWithRefs = {
        ...mockPosition,
        proxyId: '990e8400-e29b-41d4-a716-446655440000',
        compPackageId: '880e8400-e29b-41d4-a716-446655440000'
      };
      mockPrisma.position.create.mockResolvedValue(positionWithRefs);

      const result = await positionService.create({
        title: 'Software Engineer',
        nodeId: '770e8400-e29b-41d4-a716-446655440000',
        proxyId: '990e8400-e29b-41d4-a716-446655440000',
        compPackageId: '880e8400-e29b-41d4-a716-446655440000'
      });

      expect(result.proxyId).toBe('990e8400-e29b-41d4-a716-446655440000');
      expect(result.compPackageId).toBe('880e8400-e29b-41d4-a716-446655440000');
    });
  });

  // ============================================================================
  // Position Read Operations Tests
  // ============================================================================

  describe('getById', () => {
    it('should return position when found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);

      const result = await positionService.getById(mockPosition.id);

      expect(mockPrisma.position.findUnique).toHaveBeenCalledWith({
        where: { id: mockPosition.id }
      });
      expect(result).toEqual({
        id: mockPosition.id,
        title: mockPosition.title,
        nodeId: mockPosition.nodeId,
        reportsToId: null,
        proxyId: null,
        compPackageId: null,
        status: 'VACANT',
        createdAt: mockPosition.createdAt,
        updatedAt: mockPosition.updatedAt
      });
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(positionService.getById('non-existent-id')).rejects.toThrow(NotFoundError);
      await expect(positionService.getById('non-existent-id')).rejects.toThrow(
        'Position not found: non-existent-id'
      );
    });
  });

  describe('getByIdWithDetails', () => {
    const positionWithDetails = {
      ...mockPosition,
      node: mockNode,
      reportsTo: { id: mockParentPosition.id, title: mockParentPosition.title },
      compPackage: { id: mockCompPackage.id, name: mockCompPackage.name, annualCost: mockCompPackage.annualCost },
      currentActor: null,
      proxy: null
    };

    it('should return position with all details when found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(positionWithDetails);

      const result = await positionService.getByIdWithDetails(mockPosition.id);

      expect(mockPrisma.position.findUnique).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        include: {
          node: true,
          reportsTo: { select: { id: true, title: true } },
          compPackage: { select: { id: true, name: true, annualCost: true } },
          currentActor: { select: { id: true, name: true, email: true } },
          proxy: { select: { id: true, name: true } }
        }
      });
      expect(result.id).toBe(mockPosition.id);
      expect(result.node).toEqual({
        id: mockNode.id,
        name: mockNode.name,
        type: mockNode.type
      });
      expect(result.reportsTo).toEqual({ id: mockParentPosition.id, title: mockParentPosition.title });
      expect(result.compPackage).toEqual({
        id: mockCompPackage.id,
        name: mockCompPackage.name,
        annualCost: mockCompPackage.annualCost
      });
    });

    it('should return position with undefined node when node is null', async () => {
      const positionNoNode = {
        ...mockPosition,
        node: null,
        reportsTo: null,
        compPackage: null,
        currentActor: null,
        proxy: null
      };
      mockPrisma.position.findUnique.mockResolvedValue(positionNoNode);

      const result = await positionService.getByIdWithDetails(mockPosition.id);

      expect(result.node).toBeUndefined();
      expect(result.reportsTo).toBeNull();
      expect(result.compPackage).toBeNull();
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(positionService.getByIdWithDetails('non-existent-id')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should return paginated positions with default pagination', async () => {
      const positions = [mockPosition, mockPositionOccupied];
      mockPrisma.position.findMany.mockResolvedValue(positions);
      mockPrisma.position.count.mockResolvedValue(2);

      const result = await positionService.list();

      expect(result).toEqual({
        positions: positions.map(p => ({
          id: p.id,
          title: p.title,
          nodeId: p.nodeId,
          reportsToId: p.reportsToId,
          proxyId: p.proxyId,
          compPackageId: p.compPackageId,
          status: p.status,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt
        })),
        total: 2,
        page: 1,
        limit: 20
      });
      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should return paginated positions with custom pagination', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPosition]);
      mockPrisma.position.count.mockResolvedValue(50);

      const result = await positionService.list({ page: 3, limit: 10 });

      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 20,
        take: 10,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should filter positions by nodeId', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPosition]);
      mockPrisma.position.count.mockResolvedValue(1);

      await positionService.list({ nodeId: '770e8400-e29b-41d4-a716-446655440000' });

      expect(mockPrisma.position.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { nodeId: '770e8400-e29b-41d4-a716-446655440000' }
        })
      );
    });

    it('should filter positions by status', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPositionOccupied]);
      mockPrisma.position.count.mockResolvedValue(1);

      await positionService.list({ status: 'OCCUPIED' });

      expect(mockPrisma.position.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'OCCUPIED' }
        })
      );
    });

    it('should filter positions by both nodeId and status', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPositionOccupied]);
      mockPrisma.position.count.mockResolvedValue(1);

      await positionService.list({
        nodeId: '770e8400-e29b-41d4-a716-446655440000',
        status: 'OCCUPIED'
      });

      expect(mockPrisma.position.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            nodeId: '770e8400-e29b-41d4-a716-446655440000',
            status: 'OCCUPIED'
          }
        })
      );
    });
  });

  // ============================================================================
  // Position Update Tests
  // ============================================================================

  describe('update', () => {
    it('should update position title', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      const updatedPosition = { ...mockPosition, title: 'Senior Software Engineer' };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPosition.id, { title: 'Senior Software Engineer' });

      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: { title: 'Senior Software Engineer' }
      });
      expect(result.title).toBe('Senior Software Engineer');
    });

    it('should update position reportsToId', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      const updatedPosition = { ...mockPosition, reportsToId: mockParentPosition.id };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPosition.id, {
        reportsToId: mockParentPosition.id
      });

      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: { reportsToId: mockParentPosition.id }
      });
      expect(result.reportsToId).toBe(mockParentPosition.id);
    });

    it('should update position status', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      const updatedPosition = { ...mockPosition, status: 'OCCUPIED' as PositionStatus };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPosition.id, { status: 'OCCUPIED' });

      expect(result.status).toBe('OCCUPIED');
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(
        positionService.update('non-existent-id', { title: 'New Title' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError for invalid status transition from OCCUPIED to OCCUPIED', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPositionOccupied);
      // Mock update to return a value (validation should throw first, but we need this in case it doesn't)
      mockPrisma.position.update.mockResolvedValue({ ...mockPositionOccupied, status: 'OCCUPIED' });

      await expect(
        positionService.update(mockPositionOccupied.id, { status: 'OCCUPIED' })
      ).rejects.toThrow(ValidationError);

      await expect(
        positionService.update(mockPositionOccupied.id, { status: 'OCCUPIED' })
      ).rejects.toThrow('Cannot transition from OCCUPIED to OCCUPIED');
    });

    it('should throw ValidationError for invalid status transition from ARCHIVED to OCCUPIED', async () => {
      const archivedPosition = { ...mockPosition, status: 'ARCHIVED' as PositionStatus };
      mockPrisma.position.findUnique.mockResolvedValue(archivedPosition);

      await expect(
        positionService.update(mockPosition.id, { status: 'OCCUPIED' })
      ).rejects.toThrow(ValidationError);

      await expect(
        positionService.update(mockPosition.id, { status: 'OCCUPIED' })
      ).rejects.toThrow('Cannot transition from ARCHIVED to OCCUPIED');
    });

    it('should allow valid transition from VACANT to OCCUPIED', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      const updatedPosition = { ...mockPosition, status: 'OCCUPIED' as PositionStatus };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPosition.id, { status: 'OCCUPIED' });

      expect(result.status).toBe('OCCUPIED');
    });

    it('should allow valid transition from OCCUPIED to VACANT', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPositionOccupied);
      const updatedPosition = { ...mockPositionOccupied, status: 'VACANT' as PositionStatus };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPositionOccupied.id, { status: 'VACANT' });

      expect(result.status).toBe('VACANT');
    });

    it('should allow valid transition from ARCHIVED to VACANT', async () => {
      const archivedPosition = { ...mockPosition, status: 'ARCHIVED' as PositionStatus };
      mockPrisma.position.findUnique.mockResolvedValue(archivedPosition);
      const updatedPosition = { ...archivedPosition, status: 'VACANT' as PositionStatus };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.update(mockPosition.id, { status: 'VACANT' });

      expect(result.status).toBe('VACANT');
    });

    it('should not update any fields when input is empty', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.position.update.mockResolvedValue(mockPosition);

      const result = await positionService.update(mockPosition.id, {});

      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: {}
      });
      expect(result).toEqual({
        id: mockPosition.id,
        title: mockPosition.title,
        nodeId: mockPosition.nodeId,
        reportsToId: null,
        proxyId: null,
        compPackageId: null,
        status: 'VACANT',
        createdAt: mockPosition.createdAt,
        updatedAt: mockPosition.updatedAt
      });
    });
  });

  // ============================================================================
  // Reports-To Chain Query Tests
  // ============================================================================

  describe('getReportsChain', () => {
    it('should return single-item chain when position has no parent', async () => {
      const positionNoParent = {
        ...mockPosition,
        node: { id: mockNode.id, name: mockNode.name }
      };
      mockPrisma.position.findUnique.mockResolvedValue(positionNoParent);

      const result = await positionService.getReportsChain(mockPosition.id);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: mockPosition.id,
        title: mockPosition.title,
        nodeId: mockNode.id,
        nodeName: mockNode.name
      });
    });

    it('should return full chain up to root', async () => {
      // Position chain: child -> parent -> null
      const childWithNode = {
        ...mockChildPosition,
        node: { id: mockNode.id, name: mockNode.name }
      };
      const parentWithNode = {
        ...mockParentPosition,
        node: { id: mockNode.id, name: mockNode.name }
      };

      // First call is initial check, then child, then parent, then null (break)
      mockPrisma.position.findUnique
        .mockResolvedValueOnce(childWithNode) // initial check
        .mockResolvedValueOnce(childWithNode) // first iteration
        .mockResolvedValueOnce(parentWithNode) // second iteration
        .mockResolvedValueOnce(null); // third iteration - break

      const result = await positionService.getReportsChain(mockChildPosition.id);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockChildPosition.id,
        title: mockChildPosition.title,
        nodeId: mockNode.id,
        nodeName: mockNode.name
      });
      expect(result[1]).toEqual({
        id: mockParentPosition.id,
        title: mockParentPosition.title,
        nodeId: mockNode.id,
        nodeName: mockNode.name
      });
    });

    it('should handle cycle detection by stopping at visited position', async () => {
      // Create a cycle: position1 -> position2 -> position1
      const pos1WithNode = {
        ...mockPosition,
        id: 'pos1',
        reportsToId: 'pos2',
        node: { id: mockNode.id, name: mockNode.name }
      };
      const pos2WithNode = {
        ...mockPosition,
        id: 'pos2',
        reportsToId: 'pos1', // Creates cycle back to pos1
        node: { id: mockNode.id, name: mockNode.name }
      };

      // First call is initial position check, then pos1 and pos2
      mockPrisma.position.findUnique
        .mockResolvedValueOnce(pos1WithNode) // initial check
        .mockResolvedValueOnce(pos1WithNode) // first iteration
        .mockResolvedValueOnce(pos2WithNode); // second iteration

      const result = await positionService.getReportsChain('pos1');

      // Should stop after visiting pos1 again (cycle detected)
      expect(result).toHaveLength(2);
    });

    it('should throw NotFoundError when position does not exist', async () => {
      // Initial position check returns null
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(
        positionService.getReportsChain('non-existent-id')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getSubordinates', () => {
    it('should return all direct subordinate positions', async () => {
      const subordinates = [mockChildPosition, { ...mockChildPosition, id: 'another-child' }];
      mockPrisma.position.findMany.mockResolvedValue(subordinates);

      const result = await positionService.getSubordinates(mockParentPosition.id);

      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: { reportsToId: mockParentPosition.id },
        orderBy: { title: 'asc' }
      });
      expect(result).toHaveLength(2);
      expect(result[0].reportsToId).toBe(mockParentPosition.id);
    });

    it('should return empty array when no subordinates exist', async () => {
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await positionService.getSubordinates(mockPosition.id);

      expect(result).toHaveLength(0);
    });
  });

  describe('getVacantPositions', () => {
    it('should return all vacant positions in a node', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPosition]);

      const result = await positionService.getVacantPositions(mockNode.id);

      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: {
          nodeId: mockNode.id,
          status: 'VACANT'
        },
        orderBy: { title: 'asc' }
      });
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('VACANT');
    });

    it('should return empty array when no vacant positions exist', async () => {
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await positionService.getVacantPositions(mockNode.id);

      expect(result).toHaveLength(0);
    });
  });

  // ============================================================================
  // Position-Compensation Link Tests
  // ============================================================================

  describe('linkCompPackage', () => {
    it('should link compensation package to position', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockCompPackage);
      const updatedPosition = {
        ...mockPosition,
        compPackageId: mockCompPackage.id
      };
      mockPrisma.position.update.mockResolvedValue(updatedPosition);

      const result = await positionService.linkCompPackage(mockPosition.id, mockCompPackage.id);

      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: { compPackageId: mockCompPackage.id }
      });
      expect(result.compPackageId).toBe(mockCompPackage.id);
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(
        positionService.linkCompPackage('non-existent-id', mockCompPackage.id)
      ).rejects.toThrow(NotFoundError);

      await expect(
        positionService.linkCompPackage('non-existent-id', mockCompPackage.id)
      ).rejects.toThrow('Position not found: non-existent-id');
    });

    it('should throw NotFoundError when compensation package does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      await expect(
        positionService.linkCompPackage(mockPosition.id, 'non-existent-package-id')
      ).rejects.toThrow(NotFoundError);

      await expect(
        positionService.linkCompPackage(mockPosition.id, 'non-existent-package-id')
      ).rejects.toThrow('CompPackage not found: non-existent-package-id');
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('edge cases', () => {
    it('should handle position with all optional fields populated', async () => {
      const fullPosition = {
        ...mockPosition,
        reportsToId: mockParentPosition.id,
        proxyId: '990e8400-e29b-41d4-a716-446655440000',
        compPackageId: mockCompPackage.id,
        currentActorId: '660e8400-e29b-41d4-a716-446655440000'
      };

      mockPrisma.position.findUnique.mockResolvedValue(fullPosition);

      const result = await positionService.getById(mockPosition.id);

      expect(result.reportsToId).toBe(mockParentPosition.id);
      expect(result.proxyId).toBe('990e8400-e29b-41d4-a716-446655440000');
      expect(result.compPackageId).toBe(mockCompPackage.id);
    });

    it('should handle list with page 0 (uses 0 as skip value)', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPosition]);
      mockPrisma.position.count.mockResolvedValue(1);

      const result = await positionService.list({ page: 0 });

      // page 0 is not defaulted to 1 with ?? operator
      expect(result.page).toBe(0);
    });

    it('should handle list with negative page', async () => {
      mockPrisma.position.findMany.mockResolvedValue([mockPosition]);
      mockPrisma.position.count.mockResolvedValue(1);

      const result = await positionService.list({ page: -5 });

      // negative page is not validated, uses as-is
      expect(result.page).toBe(-5);
    });
  });
});
