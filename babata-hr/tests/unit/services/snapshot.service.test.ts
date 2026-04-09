// Snapshot Service Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SnapshotService } from '../../../../src/services/snapshot.service.js';
import { NotFoundError } from '../../../../src/lib/errors.js';

// Mock Prisma client
function createMockPrisma() {
  return {
    actor: {
      findUnique: vi.fn(),
    },
    snapshot: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    eventStore: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    node: {
      findUnique: vi.fn(),
    },
    position: {
      findUnique: vi.fn(),
    },
    compPackage: {
      findUnique: vi.fn(),
    },
  };
}

// Test fixtures
const createMockSnapshot = () => ({
  id: 'snapshot-1',
  aggregateId: 'actor-1',
  aggregateType: 'Actor',
  state: { id: 'actor-1', name: 'John Doe', email: 'john@example.com', status: 'ACTIVE', positionId: null },
  version: 5,
  validUntil: null,
  createdAt: new Date('2024-01-15'),
});

const createMockSnapshotWithValidity = () => ({
  id: 'snapshot-1',
  aggregateId: 'actor-1',
  aggregateType: 'Actor',
  state: { id: 'actor-1', name: 'John Doe', email: 'john@example.com', status: 'ACTIVE', positionId: null },
  version: 5,
  validUntil: new Date('2024-12-31'),
  createdAt: new Date('2024-01-15'),
});

const createMockEvent = () => ({
  id: 'event-1',
  aggregateId: 'actor-1',
  aggregateType: 'Actor',
  eventType: 'ActorAssigned',
  payload: { positionId: 'position-1' },
  metadata: {},
  timestamp: new Date('2024-01-20'),
  version: 6,
});

const createMockActor = () => ({
  id: 'actor-1',
  name: 'John Doe',
  email: 'john@example.com',
  status: 'ACTIVE',
  currentPositionId: null,
});

const createMockActorWithPosition = () => ({
  id: 'actor-1',
  name: 'John Doe',
  email: 'john@example.com',
  status: 'ACTIVE',
  currentPositionId: 'position-1',
});

const createMockPosition = () => ({
  id: 'position-1',
  title: 'Software Engineer',
  nodeId: 'node-1',
  status: 'VACANT',
  currentActorId: null,
  compPackageId: null,
});

const createMockNode = () => ({
  id: 'node-1',
  name: 'Engineering',
  budgetLimit: 100000,
});

describe('SnapshotService', () => {
  let snapshotService: SnapshotService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    snapshotService = new SnapshotService(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // createSnapshot Tests
  // ============================================================================

  describe('createSnapshot', () => {
    it('should create a snapshot successfully', async () => {
      const mockSnapshot = createMockSnapshot();
      mockPrisma.snapshot.upsert.mockResolvedValue(mockSnapshot);

      const result = await snapshotService.createSnapshot(
        'actor-1',
        'Actor',
        { id: 'actor-1', name: 'John Doe' },
        5
      );

      expect(mockPrisma.snapshot.upsert).toHaveBeenCalledWith({
        where: {
          aggregateId_aggregateType: {
            aggregateId: 'actor-1',
            aggregateType: 'Actor',
          },
        },
        create: expect.objectContaining({
          aggregateId: 'actor-1',
          aggregateType: 'Actor',
          state: { id: 'actor-1', name: 'John Doe' },
          version: 5,
        }),
        update: expect.objectContaining({
          state: { id: 'actor-1', name: 'John Doe' },
          version: 5,
        }),
      });
      expect(result).toEqual(mockSnapshot);
    });

    it('should create a snapshot with validUntil date', async () => {
      const mockSnapshot = createMockSnapshotWithValidity();
      mockPrisma.snapshot.upsert.mockResolvedValue(mockSnapshot);
      const validUntil = new Date('2024-12-31');

      const result = await snapshotService.createSnapshot(
        'actor-1',
        'Actor',
        { id: 'actor-1', name: 'John Doe' },
        5,
        validUntil
      );

      expect(mockPrisma.snapshot.upsert).toHaveBeenCalledWith({
        where: {
          aggregateId_aggregateType: {
            aggregateId: 'actor-1',
            aggregateType: 'Actor',
          },
        },
        create: expect.objectContaining({
          validUntil: validUntil,
        }),
        update: expect.objectContaining({
          validUntil: validUntil,
        }),
      });
      expect(result).toEqual(mockSnapshot);
    });
  });

  // ============================================================================
  // getStateAt Tests
  // ============================================================================

  describe('getStateAt', () => {
    it('should return state from snapshot when validUntil is after asOf', async () => {
      const asOf = new Date('2024-06-15');
      const mockSnapshot = createMockSnapshotWithValidity();
      mockPrisma.snapshot.findFirst.mockResolvedValue(mockSnapshot);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const result = await snapshotService.getStateAt(
        'actor-1',
        'Actor',
        asOf,
        (state) => state || { id: 'actor-1', name: 'John Doe' }
      );

      expect(result.snapshot).toEqual(mockSnapshot);
      expect(result.events).toEqual([]);
      // When eventsToReplay is empty, reducer is NOT called (Array.reduce returns initial value)
      // So result.state equals the initial state which is snapshot.state
      expect(result.state).toEqual(mockSnapshot.state);
    });

    it('should replay events when snapshot is older than asOf date', async () => {
      const asOf = new Date('2024-01-25');
      const oldSnapshot = { ...createMockSnapshot(), createdAt: new Date('2024-01-10') };
      const mockEvent = createMockEvent();
      mockPrisma.snapshot.findFirst.mockResolvedValue(oldSnapshot);
      mockPrisma.eventStore.findMany.mockResolvedValue([mockEvent]);

      const reducer = vi.fn().mockReturnValue({ id: 'actor-1', name: 'John Doe', positionId: 'position-1' });
      const result = await snapshotService.getStateAt('actor-1', 'Actor', asOf, reducer);

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: 'actor-1',
          timestamp: {
            gte: oldSnapshot.createdAt,
            lte: asOf,
          },
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }],
      });
      expect(result.events).toEqual([mockEvent]);
      expect(reducer).toHaveBeenCalled();
    });

    it('should use snapshot state and replay no events when validUntil is after asOf', async () => {
      const asOf = new Date('2024-06-15');
      const futureValidSnapshot = {
        ...createMockSnapshotWithValidity(),
        createdAt: new Date('2024-01-01'),
        validUntil: new Date('2024-12-31'),
      };
      mockPrisma.snapshot.findFirst.mockResolvedValue(futureValidSnapshot);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const reducer = vi.fn();
      const result = await snapshotService.getStateAt('actor-1', 'Actor', asOf, reducer);

      expect(result.snapshot).toEqual(futureValidSnapshot);
      expect(result.events).toEqual([]);
      // When eventsToReplay is empty, reducer is NOT called
      expect(reducer).not.toHaveBeenCalled();
    });

    it('should replay all events from beginning when no snapshot exists', async () => {
      const asOf = new Date('2024-01-25');
      const mockEvent = createMockEvent();
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([mockEvent]);

      const reducer = vi.fn().mockReturnValue({ id: 'actor-1', name: 'John Doe' });
      const result = await snapshotService.getStateAt('actor-1', 'Actor', asOf, reducer);

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: 'actor-1',
          timestamp: {
            lte: asOf,
          },
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }],
      });
      expect(result.snapshot).toBeUndefined();
      expect(result.events).toEqual([mockEvent]);
    });

    it('should handle reducer returning null initially', async () => {
      const asOf = new Date('2024-01-25');
      const mockEvent = createMockEvent();
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([mockEvent]);

      const reducer = vi.fn().mockReturnValue({ id: 'actor-1', name: 'John Doe' });
      const result = await snapshotService.getStateAt('actor-1', 'Actor', asOf, reducer);

      expect(result.state).toEqual({ id: 'actor-1', name: 'John Doe' });
    });
  });

  // ============================================================================
  // getActorStateAt Tests
  // ============================================================================

  describe('getActorStateAt', () => {
    it('should return actor state at point in time with events', async () => {
      const asOf = new Date('2024-01-20');
      const mockEvent = createMockEvent();
      mockPrisma.actor.findUnique.mockResolvedValue(createMockActor());
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      // Include an event to trigger the reducer so state is properly reconstructed
      mockPrisma.eventStore.findMany.mockResolvedValue([mockEvent]);

      const result = await snapshotService.getActorStateAt('actor-1', asOf);

      expect(result.state.id).toBe('actor-1');
      expect(result.state.name).toBe('John Doe');
      expect(result.state.email).toBe('john@example.com');
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(
        snapshotService.getActorStateAt('nonexistent', new Date())
      ).rejects.toThrow(NotFoundError);
    });

    it('should apply ActorAssigned event correctly', async () => {
      const asOf = new Date('2024-01-25');
      const mockActor = createMockActor();
      const assignedEvent = {
        ...createMockEvent(),
        eventType: 'ActorAssigned',
        payload: { positionId: 'position-1' },
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([assignedEvent]);

      const result = await snapshotService.getActorStateAt('actor-1', asOf);

      expect(result.state.positionId).toBe('position-1');
      expect(result.state.status).toBe('ACTIVE');
    });

    it('should apply ActorTransferred event correctly', async () => {
      const asOf = new Date('2024-01-25');
      const mockActor = createMockActorWithPosition();
      const transferredEvent = {
        ...createMockEvent(),
        eventType: 'ActorTransferred',
        payload: { toPositionId: 'position-2' },
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([transferredEvent]);

      const result = await snapshotService.getActorStateAt('actor-1', asOf);

      expect(result.state.positionId).toBe('position-2');
    });

    it('should apply ActorTerminated event correctly', async () => {
      const asOf = new Date('2024-01-25');
      const mockActor = createMockActorWithPosition();
      const terminatedEvent = {
        ...createMockEvent(),
        eventType: 'ActorTerminated',
        payload: {},
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([terminatedEvent]);

      const result = await snapshotService.getActorStateAt('actor-1', asOf);

      expect(result.state.positionId).toBeNull();
      expect(result.state.status).toBe('TERMINATED');
    });

    it('should handle unknown event type without changing state', async () => {
      const asOf = new Date('2024-01-25');
      const mockActor = createMockActor();
      const unknownEvent = {
        ...createMockEvent(),
        eventType: 'UnknownEvent',
        payload: { data: 'test' },
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([unknownEvent]);

      const result = await snapshotService.getActorStateAt('actor-1', asOf);

      expect(result.state.positionId).toBeNull();
      expect(result.state.status).toBe('ACTIVE');
    });
  });

  // ============================================================================
  // invalidateSnapshots Tests
  // ============================================================================

  describe('invalidateSnapshots', () => {
    it('should invalidate all snapshots for an aggregate', async () => {
      mockPrisma.snapshot.updateMany.mockResolvedValue({ count: 3 });

      await snapshotService.invalidateSnapshots('actor-1');

      expect(mockPrisma.snapshot.updateMany).toHaveBeenCalledWith({
        where: { aggregateId: 'actor-1' },
        data: { validUntil: expect.any(Date) },
      });
    });
  });

  // ============================================================================
  // cleanupExpired Tests
  // ============================================================================

  describe('cleanupExpired', () => {
    it('should delete expired snapshots and return count', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 5 });

      const result = await snapshotService.cleanupExpired();

      expect(mockPrisma.snapshot.deleteMany).toHaveBeenCalledWith({
        where: {
          validUntil: {
            lt: expect.any(Date),
          },
        },
      });
      expect(result).toBe(5);
    });

    it('should return 0 when no expired snapshots exist', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 0 });

      const result = await snapshotService.cleanupExpired();

      expect(result).toBe(0);
    });
  });

  // ============================================================================
  // getLatestSnapshot Tests
  // ============================================================================

  describe('getLatestSnapshot', () => {
    it('should return the latest snapshot for an aggregate', async () => {
      const mockSnapshot = createMockSnapshot();
      mockPrisma.snapshot.findFirst.mockResolvedValue(mockSnapshot);

      const result = await snapshotService.getLatestSnapshot('actor-1', 'Actor');

      expect(mockPrisma.snapshot.findFirst).toHaveBeenCalledWith({
        where: {
          aggregateId: 'actor-1',
          aggregateType: 'Actor',
          OR: [
            { validUntil: null },
            { validUntil: { gt: expect.any(Date) } },
          ],
        },
        orderBy: { version: 'desc' },
      });
      expect(result).toEqual(mockSnapshot);
    });

    it('should return null when no snapshot exists', async () => {
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);

      const result = await snapshotService.getLatestSnapshot('actor-1', 'Actor');

      expect(result).toBeNull();
    });
  });

  // ============================================================================
  // getSnapshotHistory Tests
  // ============================================================================

  describe('getSnapshotHistory', () => {
    it('should return snapshot history for an aggregate', async () => {
      const snapshot1 = createMockSnapshot();
      const snapshot2 = { ...createMockSnapshot(), id: 'snapshot-2', version: 4 };
      mockPrisma.snapshot.findMany.mockResolvedValue([snapshot1, snapshot2]);

      const result = await snapshotService.getSnapshotHistory('actor-1', 'Actor');

      expect(mockPrisma.snapshot.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: 'actor-1',
          aggregateType: 'Actor',
        },
        orderBy: { version: 'desc' },
        take: 10,
      });
      expect(result).toHaveLength(2);
      expect(result[0].version).toBe(5);
      expect(result[1].version).toBe(4);
    });

    it('should respect limit option', async () => {
      const mockSnapshot = createMockSnapshot();
      mockPrisma.snapshot.findMany.mockResolvedValue([mockSnapshot]);

      const result = await snapshotService.getSnapshotHistory('actor-1', 'Actor', { limit: 1 });

      expect(mockPrisma.snapshot.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: 'actor-1',
          aggregateType: 'Actor',
        },
        orderBy: { version: 'desc' },
        take: 1,
      });
      expect(result).toHaveLength(1);
    });

    it('should return empty array when no history exists', async () => {
      mockPrisma.snapshot.findMany.mockResolvedValue([]);

      const result = await snapshotService.getSnapshotHistory('actor-1', 'Actor');

      expect(result).toHaveLength(0);
    });

    it('should map snapshot fields correctly', async () => {
      const snapshotWithAllFields = {
        id: 'snapshot-1',
        aggregateId: 'actor-1',
        aggregateType: 'Actor',
        state: { id: 'actor-1', name: 'John' },
        version: 3,
        validUntil: new Date('2024-12-31'),
        createdAt: new Date('2024-01-15'),
      };
      mockPrisma.snapshot.findMany.mockResolvedValue([snapshotWithAllFields]);

      const result = await snapshotService.getSnapshotHistory('actor-1', 'Actor');

      expect(result[0]).toEqual({
        id: 'snapshot-1',
        aggregateId: 'actor-1',
        aggregateType: 'Actor',
        state: { id: 'actor-1', name: 'John' },
        version: 3,
        validUntil: new Date('2024-12-31'),
        createdAt: new Date('2024-01-15'),
      });
    });
  });
});
