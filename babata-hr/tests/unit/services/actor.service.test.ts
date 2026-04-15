// Actor Service Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ActorService } from '../../../src/services/actor.service.js';
import { NotFoundError, ConflictError, ValidationError } from '../../../src/lib/errors.js';
import { ActorStatus } from '../../../src/lib/validation.js';

// Mock Prisma client
function createMockPrisma() {
  return {
    actor: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn()
    },
    position: {
      findUnique: vi.fn(),
      update: vi.fn()
    }
  };
}

// Test fixtures
const mockActor = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'John Doe',
  email: 'john@example.com',
  skillTags: ['typescript', 'node'],
  status: 'ONBOARDING' as ActorStatus,
  currentPositionId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockActorActive = {
  ...mockActor,
  id: '550e8400-e29b-41d4-a716-446655440001',
  status: 'ACTIVE' as ActorStatus
};

const mockPosition = {
  id: '660e8400-e29b-41d4-a716-446655440000',
  title: 'Software Engineer',
  nodeId: '770e8400-e29b-41d4-a716-446655440000',
  status: 'VACANT',
  currentActorId: null
};

const mockPositionOccupied = {
  ...mockPosition,
  status: 'OCCUPIED',
  currentActorId: '880e8400-e29b-41d4-a716-446655440000'
};

describe('ActorService', () => {
  let actorService: ActorService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    actorService = new ActorService(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // Actor Creation (Onboarding) Tests
  // ============================================================================

  describe('create', () => {
    it('should create a new actor with default ONBOARDING status', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(mockActor);

      const result = await actorService.create({
        name: 'John Doe',
        email: 'john@example.com'
      });

      expect(mockPrisma.actor.findUnique).toHaveBeenCalledWith({
        where: { email: 'john@example.com' }
      });
      expect(mockPrisma.actor.create).toHaveBeenCalledWith({
        data: {
          name: 'John Doe',
          email: 'john@example.com',
          skillTags: [],
          status: 'ONBOARDING'
        }
      });
      expect(result).toEqual({
        id: mockActor.id,
        name: mockActor.name,
        email: mockActor.email,
        skillTags: mockActor.skillTags,
        status: mockActor.status,
        currentPositionId: null,
        createdAt: mockActor.createdAt,
        updatedAt: mockActor.updatedAt
      });
    });

    it('should create actor with provided status and skill tags', async () => {
      const actorWithSkills = {
        ...mockActor,
        status: 'ACTIVE' as ActorStatus,
        skillTags: ['typescript', 'node', 'prisma']
      };
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithSkills);

      const result = await actorService.create({
        name: 'John Doe',
        email: 'john@example.com',
        status: 'ACTIVE',
        skillTags: ['typescript', 'node', 'prisma']
      });

      expect(mockPrisma.actor.create).toHaveBeenCalledWith({
        data: {
          name: 'John Doe',
          email: 'john@example.com',
          skillTags: ['typescript', 'node', 'prisma'],
          status: 'ACTIVE'
        }
      });
      expect(result.skillTags).toEqual(['typescript', 'node', 'prisma']);
      expect(result.status).toBe('ACTIVE');
    });

    it('should throw ConflictError when email already exists', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);

      await expect(
        actorService.create({
          name: 'John Doe',
          email: 'john@example.com'
        })
      ).rejects.toThrow(ConflictError);

      await expect(
        actorService.create({
          name: 'John Doe',
          email: 'john@example.com'
        })
      ).rejects.toThrow('Actor with this email already exists');
    });
  });

  // ============================================================================
  // Actor Queries Tests
  // ============================================================================

  describe('getById', () => {
    it('should return actor when found', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);

      const result = await actorService.getById(mockActor.id);

      expect(mockPrisma.actor.findUnique).toHaveBeenCalledWith({
        where: { id: mockActor.id }
      });
      expect(result).toEqual({
        id: mockActor.id,
        name: mockActor.name,
        email: mockActor.email,
        skillTags: mockActor.skillTags,
        status: mockActor.status,
        currentPositionId: null,
        createdAt: mockActor.createdAt,
        updatedAt: mockActor.updatedAt
      });
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(actorService.getById('non-existent-id')).rejects.toThrow(NotFoundError);
      await expect(actorService.getById('non-existent-id')).rejects.toThrow('Actor not found: non-existent-id');
    });
  });

  describe('getByIdWithPosition', () => {
    it('should return actor with position details when position exists', async () => {
      const actorWithPosition = {
        ...mockActor,
        currentPosition: {
          id: '660e8400-e29b-41d4-a716-446655440000',
          title: 'Software Engineer',
          node: {
            id: '770e8400-e29b-41d4-a716-446655440000',
            name: 'Engineering'
          }
        }
      };
      mockPrisma.actor.findUnique.mockResolvedValue(actorWithPosition);

      const result = await actorService.getByIdWithPosition(mockActor.id);

      expect(result.currentPosition).toEqual({
        id: '660e8400-e29b-41d4-a716-446655440000',
        title: 'Software Engineer',
        nodeId: '770e8400-e29b-41d4-a716-446655440000',
        nodeName: 'Engineering'
      });
    });

    it('should return actor with null position when not assigned', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);

      const result = await actorService.getByIdWithPosition(mockActor.id);

      expect(result.currentPosition).toBeNull();
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(actorService.getByIdWithPosition('non-existent-id')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should return paginated actors with default pagination', async () => {
      const actors = [mockActor, { ...mockActor, id: 'another-id' }];
      mockPrisma.actor.findMany.mockResolvedValue(actors);
      mockPrisma.actor.count.mockResolvedValue(2);

      const result = await actorService.list();

      expect(result).toEqual({
        actors: actors.map(a => ({
          id: a.id,
          name: a.name,
          email: a.email,
          skillTags: a.skillTags,
          status: a.status,
          currentPositionId: null,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt
        })),
        total: 2,
        page: 1,
        limit: 20
      });
      expect(mockPrisma.actor.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should filter actors by status', async () => {
      mockPrisma.actor.findMany.mockResolvedValue([mockActorActive]);
      mockPrisma.actor.count.mockResolvedValue(1);

      const result = await actorService.list({ status: 'ACTIVE' });

      expect(mockPrisma.actor.findMany).toHaveBeenCalledWith({
        where: { status: 'ACTIVE' },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' }
      });
      expect(result.actors[0].status).toBe('ACTIVE');
    });

    it('should handle custom pagination', async () => {
      mockPrisma.actor.findMany.mockResolvedValue([mockActor]);
      mockPrisma.actor.count.mockResolvedValue(50);

      const result = await actorService.list({ page: 3, limit: 10 });

      expect(mockPrisma.actor.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 20,
        take: 10,
        orderBy: { createdAt: 'desc' }
      });
      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
    });
  });

  // ============================================================================
  // Actor Update Tests
  // ============================================================================

  describe('update', () => {
    it('should update actor name', async () => {
      const updatedActor = { ...mockActor, name: 'Jane Doe' };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.update(mockActor.id, { name: 'Jane Doe' });

      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: mockActor.id },
        data: { name: 'Jane Doe' }
      });
      expect(result.name).toBe('Jane Doe');
    });

    it('should update actor email', async () => {
      const updatedActor = { ...mockActor, email: 'jane@example.com' };
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor) // First call for existence check
        .mockResolvedValueOnce(null); // Second call for email uniqueness check
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.update(mockActor.id, { email: 'jane@example.com' });

      expect(result.email).toBe('jane@example.com');
    });

    it('should throw ConflictError when updating to existing email', async () => {
      const existingActor = { ...mockActor, id: 'different-id', email: 'existing@example.com' };
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor) // First call for existence check
        .mockResolvedValueOnce(existingActor); // Second call for email uniqueness check

      await expect(
        actorService.update(mockActor.id, { email: 'existing@example.com' })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        actorService.update('non-existent-id', { name: 'Jane' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should update multiple fields at once', async () => {
      const updatedActor = {
        ...mockActor,
        name: 'Jane Doe',
        email: 'jane@example.com',
        skillTags: ['new-skill']
      };
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(mockActor)
        .mockResolvedValueOnce(null);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.update(mockActor.id, {
        name: 'Jane Doe',
        email: 'jane@example.com',
        skillTags: ['new-skill']
      });

      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: mockActor.id },
        data: {
          name: 'Jane Doe',
          email: 'jane@example.com',
          skillTags: ['new-skill']
        }
      });
      expect(result.name).toBe('Jane Doe');
      expect(result.email).toBe('jane@example.com');
      expect(result.skillTags).toEqual(['new-skill']);
    });
  });

  // ============================================================================
  // Actor State Transitions Tests
  // ============================================================================

  describe('updateStatus', () => {
    it('should transition from ONBOARDING to ACTIVE', async () => {
      const updatedActor = { ...mockActor, status: 'ACTIVE' as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.updateStatus(mockActor.id, 'ACTIVE');

      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: mockActor.id },
        data: { status: 'ACTIVE' }
      });
      expect(result.status).toBe('ACTIVE');
    });

    it('should transition from ONBOARDING to TERMINATED', async () => {
      const updatedActor = { ...mockActor, status: 'TERMINATED' as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.updateStatus(mockActor.id, 'TERMINATED');

      expect(result.status).toBe('TERMINATED');
    });

    it('should transition from ACTIVE to INACTIVE', async () => {
      const updatedActor = { ...mockActorActive, status: 'INACTIVE' as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActorActive);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.updateStatus(mockActorActive.id, 'INACTIVE');

      expect(result.status).toBe('INACTIVE');
    });

    it('should transition from ACTIVE to OFFBOARDING', async () => {
      const updatedActor = { ...mockActorActive, status: 'OFFBOARDING' as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActorActive);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.updateStatus(mockActorActive.id, 'OFFBOARDING');

      expect(result.status).toBe('OFFBOARDING');
    });

    it('should throw ValidationError for invalid transition (ONBOARDING to INACTIVE)', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);

      await expect(
        actorService.updateStatus(mockActor.id, 'INACTIVE')
      ).rejects.toThrow(ValidationError);

      await expect(
        actorService.updateStatus(mockActor.id, 'INACTIVE')
      ).rejects.toThrow('Cannot transition from ONBOARDING to INACTIVE');
    });

    it('should throw ValidationError for invalid transition (TERMINATED to ACTIVE)', async () => {
      const terminatedActor = { ...mockActor, status: 'TERMINATED' as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(terminatedActor);

      await expect(
        actorService.updateStatus(terminatedActor.id, 'ACTIVE')
      ).rejects.toThrow(ValidationError);

      await expect(
        actorService.updateStatus(terminatedActor.id, 'ACTIVE')
      ).rejects.toThrow('Cannot transition from TERMINATED to ACTIVE');
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        actorService.updateStatus('non-existent-id', 'ACTIVE')
      ).rejects.toThrow(NotFoundError);
    });
  });

  // ============================================================================
  // Position Assignment Tests
  // ============================================================================

  describe('assignToPosition', () => {
    it('should assign actor to vacant position', async () => {
      const updatedActor = { ...mockActor, currentPositionId: mockPosition.id };
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);
      mockPrisma.position.update.mockResolvedValue({ ...mockPosition, status: 'OCCUPIED' });

      const result = await actorService.assignToPosition(mockActor.id, mockPosition.id);

      expect(result.currentPositionId).toBe(mockPosition.id);
      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: {
          status: 'OCCUPIED',
          currentActor: { connect: { id: mockActor.id } }
        }
      });
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        actorService.assignToPosition('non-existent-actor', mockPosition.id)
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(
        actorService.assignToPosition(mockActor.id, 'non-existent-position')
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ConflictError when position is already occupied', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.position.findUnique.mockResolvedValue(mockPositionOccupied);

      await expect(
        actorService.assignToPosition(mockActor.id, mockPositionOccupied.id)
      ).rejects.toThrow(ConflictError);

      await expect(
        actorService.assignToPosition(mockActor.id, mockPositionOccupied.id)
      ).rejects.toThrow('Position is already occupied');
    });
  });

  describe('removeFromPosition', () => {
    it('should remove actor from current position', async () => {
      const actorWithPosition = {
        ...mockActor,
        currentPositionId: mockPosition.id,
        currentPosition: mockPosition
      };
      const updatedActor = { ...mockActor, currentPositionId: null };
      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(actorWithPosition)
        .mockResolvedValueOnce(updatedActor);
      mockPrisma.position.update.mockResolvedValue({ ...mockPosition, status: 'VACANT', currentActorId: null });

      const result = await actorService.removeFromPosition(mockActor.id);

      expect(result.currentPositionId).toBeNull();
      expect(mockPrisma.position.update).toHaveBeenCalledWith({
        where: { id: mockPosition.id },
        data: {
          status: 'VACANT',
          currentActor: { disconnect: true }
        }
      });
    });

    it('should return actor unchanged when not assigned to any position', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);

      const result = await actorService.removeFromPosition(mockActor.id);

      expect(result).toEqual({
        id: mockActor.id,
        name: mockActor.name,
        email: mockActor.email,
        skillTags: mockActor.skillTags,
        status: mockActor.status,
        currentPositionId: null,
        createdAt: mockActor.createdAt,
        updatedAt: mockActor.updatedAt
      });
      expect(mockPrisma.position.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        actorService.removeFromPosition('non-existent-id')
      ).rejects.toThrow(NotFoundError);
    });
  });

  // ============================================================================
  // Actor Deletion Tests
  // ============================================================================

  describe('delete', () => {
    it('should soft delete actor by setting status to TERMINATED', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.actor.update.mockResolvedValue({ ...mockActor, status: 'TERMINATED' as ActorStatus });

      await actorService.delete(mockActor.id);

      expect(mockPrisma.actor.update).toHaveBeenCalledWith({
        where: { id: mockActor.id },
        data: { status: 'TERMINATED' }
      });
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(actorService.delete('non-existent-id')).rejects.toThrow(NotFoundError);
    });
  });

  // ============================================================================
  // Edge Cases and Error Handling Tests
  // ============================================================================

  describe('error handling', () => {
    it('should handle empty skillTags array', async () => {
      const actorWithEmptyTags = { ...mockActor, skillTags: [] };
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithEmptyTags);

      const result = await actorService.create({
        name: 'John Doe',
        email: 'john@example.com',
        skillTags: []
      });

      expect(result.skillTags).toEqual([]);
    });

    it('should handle special characters in name', async () => {
      const actorWithSpecialChars = {
        ...mockActor,
        name: "O'Connor-Smith Jr. (Bob)"
      };
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithSpecialChars);

      const result = await actorService.create({
        name: "O'Connor-Smith Jr. (Bob)",
        email: 'bob@example.com'
      });

      expect(result.name).toBe("O'Connor-Smith Jr. (Bob)");
    });

    it('should handle Unicode characters in name', async () => {
      const actorWithUnicode = {
        ...mockActor,
        name: '北京大学的张伟'
      };
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithUnicode);

      const result = await actorService.create({
        name: '北京大学的张伟',
        email: 'wei@example.com'
      });

      expect(result.name).toBe('北京大学的张伟');
    });

    it('should handle large number of skill tags', async () => {
      const manyTags = Array.from({ length: 100 }, (_, i) => `skill-${i}`);
      const actorWithManyTags = { ...mockActor, skillTags: manyTags };
      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithManyTags);

      const result = await actorService.create({
        name: 'John Doe',
        email: 'john@example.com',
        skillTags: manyTags
      });

      expect(result.skillTags).toHaveLength(100);
    });
  });

  // ============================================================================
  // State Transition Matrix Tests (comprehensive)
  // ============================================================================

  describe('state transition matrix', () => {
    const validTransitions: Array<[ActorStatus, ActorStatus]> = [
      ['ONBOARDING', 'ACTIVE'],
      ['ONBOARDING', 'TERMINATED'],
      ['ACTIVE', 'INACTIVE'],
      ['ACTIVE', 'OFFBOARDING'],
      ['ACTIVE', 'TERMINATED'],
      ['INACTIVE', 'ACTIVE'],
      ['INACTIVE', 'OFFBOARDING'],
      ['INACTIVE', 'TERMINATED'],
      ['OFFBOARDING', 'ACTIVE'],
      ['OFFBOARDING', 'TERMINATED']
    ];

    it.each(validTransitions)('should allow transition from %s to %s', async (fromStatus, toStatus) => {
      const actor = { ...mockActor, status: fromStatus as ActorStatus };
      const updatedActor = { ...actor, status: toStatus as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(actor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const result = await actorService.updateStatus(actor.id, toStatus as ActorStatus);

      expect(result.status).toBe(toStatus);
    });

    const invalidTransitions: Array<[ActorStatus, ActorStatus]> = [
      ['TERMINATED', 'ONBOARDING'],
      ['TERMINATED', 'ACTIVE'],
      ['TERMINATED', 'INACTIVE'],
      ['TERMINATED', 'OFFBOARDING'],
      ['ONBOARDING', 'INACTIVE'],
      ['ONBOARDING', 'OFFBOARDING'],
      ['ACTIVE', 'ONBOARDING'],
      ['INACTIVE', 'ONBOARDING'],
      ['OFFBOARDING', 'INACTIVE'],
      ['OFFBOARDING', 'ONBOARDING']
    ];

    it.each(invalidTransitions)('should reject transition from %s to %s', async (fromStatus, toStatus) => {
      const actor = { ...mockActor, status: fromStatus as ActorStatus };
      mockPrisma.actor.findUnique.mockResolvedValue(actor);

      await expect(
        actorService.updateStatus(actor.id, toStatus as ActorStatus)
      ).rejects.toThrow(ValidationError);
    });
  });
});
