// Event Service Unit Tests
// TDD approach - tests describe expected behavior

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventService } from '../../../../src/services/event.service.js';
import { NotFoundError, EventStoreError, SnapshotError } from '../../../../src/lib/errors.js';

// Mock the EventStore
const mockAppend = vi.fn();
const mockGetEventsForAggregate = vi.fn();
const mockGetEventsByType = vi.fn();
const mockReplay = vi.fn();

vi.mock('../../../../src/lib/event-store.js', () => ({
  EventStore: vi.fn().mockImplementation(() => ({
    append: mockAppend,
    getEventsForAggregate: mockGetEventsForAggregate,
    getEventsByType: mockGetEventsByType,
    replay: mockReplay,
  })),
}));

// Mock the SnapshotStore
const mockSave = vi.fn();
const mockGetLatest = vi.fn();
const mockInvalidate = vi.fn();
const mockCleanupExpired = vi.fn();

vi.mock('../../../../src/lib/snapshot.js', () => ({
  SnapshotStore: vi.fn().mockImplementation(() => ({
    save: mockSave,
    getLatest: mockGetLatest,
    invalidate: mockInvalidate,
    cleanupExpired: mockCleanupExpired,
  })),
}));

// Mock Prisma Client
const createMockPrisma = () => ({
  actor: {
    findUnique: vi.fn(),
  },
  position: {
    findUnique: vi.fn(),
  },
  eventStore: {
    findFirst: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
  },
  snapshot: {
    findFirst: vi.fn(),
    upsert: vi.fn(),
  },
});

// Test fixtures
const mockActor = {
  id: 'actor-1',
  name: 'John Doe',
  email: 'john@example.com',
  status: 'ACTIVE',
  positionId: 'position-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockPosition = {
  id: 'position-1',
  title: 'Engineer',
  nodeId: 'node-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockEvents = {
  assigned: {
    id: 'event-1',
    aggregateId: 'actor-1',
    aggregateType: 'Actor',
    eventType: 'ActorAssigned',
    payload: { positionId: 'position-1', positionTitle: 'Engineer', nodeName: 'Engineering' },
    metadata: {},
    timestamp: new Date('2024-01-15'),
    version: 1,
  },
  transferred: {
    id: 'event-2',
    aggregateId: 'actor-1',
    aggregateType: 'Actor',
    eventType: 'ActorTransferred',
    payload: {
      fromPositionId: 'position-1',
      fromPositionTitle: 'Engineer',
      toPositionId: 'position-2',
      toPositionTitle: 'Senior Engineer',
    },
    metadata: {},
    timestamp: new Date('2024-03-01'),
    version: 2,
  },
  terminated: {
    id: 'event-3',
    aggregateId: 'actor-1',
    aggregateType: 'Actor',
    eventType: 'ActorTerminated',
    payload: { exitType: 'VOLUNTARY', terminatedAt: new Date('2024-06-01') },
    metadata: {},
    timestamp: new Date('2024-06-01'),
    version: 3,
  },
};

const mockSnapshot = {
  id: 'snapshot-1',
  aggregateId: 'actor-1',
  aggregateType: 'Actor',
  state: { id: 'actor-1', name: 'John Doe', positionId: 'position-1' },
  version: 2,
  validUntil: new Date('2024-12-31'),
  createdAt: new Date('2024-03-01'),
};

describe('EventService', () => {
  let mockPrisma: ReturnType<typeof createMockPrisma>;
  let eventService: EventService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma = createMockPrisma();
    eventService = new EventService(mockPrisma as any);
  });

  // =========================================================================
  // getActorHistory Tests
  // =========================================================================
  describe('getActorHistory', () => {
    it('should return actor history with formatted entries', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([
        mockEvents.assigned,
        mockEvents.transferred,
        mockEvents.terminated,
      ]);

      const result = await eventService.getActorHistory('actor-1');

      expect(result).toHaveLength(3);
      expect(result[0]).toMatchObject({
        eventType: 'ActorAssigned',
        description: 'Assigned to position: Engineer',
        details: { positionId: 'position-1', nodeName: 'Engineering' },
      });
      expect(result[1]).toMatchObject({
        eventType: 'ActorTransferred',
        description: 'Transferred from Engineer to Senior Engineer',
        details: {
          fromPositionId: 'position-1',
          toPositionId: 'position-2',
        },
      });
      expect(result[2]).toMatchObject({
        eventType: 'ActorTerminated',
        description: 'Terminated (VOLUNTARY)',
        details: { exitType: 'VOLUNTARY', terminatedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(null);

      await expect(eventService.getActorHistory('non-existent')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should filter events by date range when options provided', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([mockEvents.assigned]);

      const fromDate = new Date('2024-01-01');
      const toDate = new Date('2024-01-31');

      await eventService.getActorHistory('actor-1', { from: fromDate, to: toDate });

      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('actor-1', {
        fromTimestamp: fromDate,
        toTimestamp: toDate,
      });
    });

    it('should return empty array when actor has no events', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([]);

      const result = await eventService.getActorHistory('actor-1');

      expect(result).toEqual([]);
    });

    it('should handle unknown event types in history', async () => {
      const unknownEvent = {
        id: 'event-unknown',
        aggregateId: 'actor-1',
        aggregateType: 'Actor',
        eventType: 'CustomEvent',
        payload: { customData: 'value' },
        metadata: {},
        timestamp: new Date(),
        version: 1,
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([unknownEvent]);

      const result = await eventService.getActorHistory('actor-1');

      expect(result[0]).toMatchObject({
        eventType: 'CustomEvent',
        description: 'CustomEvent',
        details: { customData: 'value' },
      });
    });
  });

  // =========================================================================
  // getPositionHistory Tests
  // =========================================================================
  describe('getPositionHistory', () => {
    it('should return position history with formatted entries', async () => {
      const compEvent = {
        id: 'event-pos-1',
        aggregateId: 'position-1',
        aggregateType: 'Position',
        eventType: 'CompPackageUpdated',
        payload: {
          oldCompPackageId: 'comp-1',
          newCompPackageId: 'comp-2',
          newCompPackageName: 'Senior Package',
          newAnnualCost: 150000,
        },
        metadata: {},
        timestamp: new Date('2024-04-01'),
        version: 1,
      };

      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockGetEventsForAggregate.mockResolvedValue([compEvent]);

      const result = await eventService.getPositionHistory('position-1');

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        eventType: 'CompPackageUpdated',
        description: 'Compensation package updated to Senior Package',
        details: {
          oldCompPackageId: 'comp-1',
          newCompPackageId: 'comp-2',
          newAnnualCost: 150000,
        },
      });
    });

    it('should throw NotFoundError when position does not exist', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      await expect(eventService.getPositionHistory('non-existent')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should filter position events by date range', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(mockPosition);
      mockGetEventsForAggregate.mockResolvedValue([]);

      const fromDate = new Date('2024-01-01');
      const toDate = new Date('2024-06-01');

      await eventService.getPositionHistory('position-1', { from: fromDate, to: toDate });

      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('position-1', {
        fromTimestamp: fromDate,
        toTimestamp: toDate,
      });
    });
  });

  // =========================================================================
  // getStateAt Tests (Snapshot + Events)
  // =========================================================================
  describe('getStateAt', () => {
    it('should reconstruct state using snapshot and events', async () => {
      const reducer = vi.fn((state: any, event: any) => ({
        ...state,
        lastEvent: event.eventType,
      }));

      mockGetLatest.mockResolvedValue(mockSnapshot);
      mockGetEventsForAggregate.mockResolvedValue([mockEvents.terminated]);

      const result = await eventService.getStateAt('actor-1', 'Actor', new Date('2024-06-15'), reducer);

      expect(result.snapshot).toBeDefined();
      expect(result.events).toHaveLength(1);
      expect(result.state).toMatchObject({ lastEvent: 'ActorTerminated' });
    });

    it('should use snapshot state when valid and replay events after snapshot time', async () => {
      const reducer = vi.fn((state: any) => state);

      // Snapshot valid until future date
      const futureSnapshot = {
        ...mockSnapshot,
        validUntil: new Date('2025-01-01'),
        createdAt: new Date('2024-03-01'),
      };

      mockGetLatest.mockResolvedValue(futureSnapshot);
      mockGetEventsForAggregate.mockResolvedValue([mockEvents.terminated]);

      const asOfDate = new Date('2024-06-15');

      await eventService.getStateAt('actor-1', 'Actor', asOfDate, reducer);

      // Should replay events from snapshot creation time to asOf date
      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('actor-1', {
        fromTimestamp: futureSnapshot.createdAt,
        toTimestamp: asOfDate,
      });
    });

    it('should replay all events when no snapshot exists', async () => {
      const reducer = vi.fn((state: any) => state);

      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([
        mockEvents.assigned,
        mockEvents.transferred,
      ]);

      await eventService.getStateAt('actor-1', 'Actor', new Date(), reducer);

      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('actor-1', {
        toTimestamp: expect.any(Date),
      });
      expect(mockGetEventsForAggregate).toHaveBeenCalledTimes(1);
    });

    it('should return undefined snapshot when none exists', async () => {
      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([]);

      const result = await eventService.getStateAt('actor-1', 'Actor', new Date(), (s) => s);

      expect(result.snapshot).toBeUndefined();
    });
  });

  // =========================================================================
  // getActorStateAt Tests
  // =========================================================================
  describe('getActorStateAt', () => {
    it('should reconstruct actor state at specific time', async () => {
      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([
        mockEvents.assigned,
        mockEvents.transferred,
      ]);

      const result = await eventService.getActorStateAt('actor-1', new Date('2024-03-15'));

      expect(result.state).toMatchObject({
        id: 'actor-1',
        positionId: 'position-2', // After transfer
      });
      expect(result.events).toHaveLength(2);
    });

    it('should return positionId null after termination', async () => {
      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([
        mockEvents.assigned,
        mockEvents.transferred,
        mockEvents.terminated,
      ]);

      const result = await eventService.getActorStateAt('actor-1', new Date('2024-06-15'));

      expect(result.state).toMatchObject({
        id: 'actor-1',
        positionId: null,
        status: 'TERMINATED',
      });
    });

    it('should return null state when no events exist', async () => {
      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([]);

      const result = await eventService.getActorStateAt('actor-1', new Date());

      // When no events exist, reducer is never called and state remains null
      expect(result.state).toBeNull();
      expect(result.events).toEqual([]);
    });
  });

  // =========================================================================
  // getEventsByType Tests
  // =========================================================================
  describe('getEventsByType', () => {
    it('should return events by type with limit', async () => {
      const events = [mockEvents.assigned, mockEvents.transferred];
      mockGetEventsByType.mockResolvedValue(events);

      const result = await eventService.getEventsByType('ActorAssigned', { limit: 10 });

      expect(result).toHaveLength(2);
      expect(mockGetEventsByType).toHaveBeenCalledWith('ActorAssigned', {
        limit: 10,
        fromTimestamp: undefined,
      });
    });

    it('should filter events by from timestamp', async () => {
      mockGetEventsByType.mockResolvedValue([]);

      const fromDate = new Date('2024-01-01');

      await eventService.getEventsByType('ActorTerminated', { from: fromDate });

      expect(mockGetEventsByType).toHaveBeenCalledWith('ActorTerminated', {
        limit: undefined,
        fromTimestamp: fromDate,
      });
    });
  });

  // =========================================================================
  // getEventsForAggregate Tests
  // =========================================================================
  describe('getEventsForAggregate', () => {
    it('should return all events for an aggregate', async () => {
      const events = [mockEvents.assigned, mockEvents.transferred, mockEvents.terminated];
      mockGetEventsForAggregate.mockResolvedValue(events);

      const result = await eventService.getEventsForAggregate('actor-1');

      expect(result).toHaveLength(3);
      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('actor-1', {
        fromTimestamp: undefined,
        toTimestamp: undefined,
      });
    });

    it('should filter events by date range', async () => {
      mockGetEventsForAggregate.mockResolvedValue([]);

      const fromDate = new Date('2024-01-01');
      const toDate = new Date('2024-06-01');

      await eventService.getEventsForAggregate('actor-1', { from: fromDate, to: toDate });

      expect(mockGetEventsForAggregate).toHaveBeenCalledWith('actor-1', {
        fromTimestamp: fromDate,
        toTimestamp: toDate,
      });
    });
  });

  // =========================================================================
  // Edge Cases
  // =========================================================================
  describe('Edge Cases', () => {
    it('should handle empty event payload gracefully', async () => {
      const eventWithEmptyPayload = {
        ...mockEvents.assigned,
        payload: {},
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([eventWithEmptyPayload]);

      const result = await eventService.getActorHistory('actor-1');

      expect(result[0].details).toEqual({});
    });

    it('should handle events with metadata', async () => {
      const eventWithMetadata = {
        ...mockEvents.assigned,
        metadata: { correlationId: 'corr-1', causationId: 'caus-1' },
      };

      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockResolvedValue([eventWithMetadata]);

      const result = await eventService.getActorHistory('actor-1');

      expect(result[0]).toBeDefined();
    });

    it('should handle state reduction with null initial state', async () => {
      mockGetLatest.mockResolvedValue(null);
      mockGetEventsForAggregate.mockResolvedValue([mockEvents.assigned]);

      const result = await eventService.getActorStateAt('actor-1', new Date());

      expect(result.state).toBeDefined();
      expect(result.events).toHaveLength(1);
    });
  });

  // =========================================================================
  // Error Handling
  // =========================================================================
  describe('Error Handling', () => {
    it('should propagate EventStoreError from getEventsForAggregate', async () => {
      mockPrisma.actor.findUnique.mockResolvedValue(mockActor);
      mockGetEventsForAggregate.mockRejectedValue(
        new EventStoreError('Failed to get events')
      );

      await expect(eventService.getActorHistory('actor-1')).rejects.toThrow(EventStoreError);
    });

    it('should propagate SnapshotError from getStateAt', async () => {
      mockGetLatest.mockRejectedValue(
        new SnapshotError('Failed to get snapshot')
      );

      await expect(
        eventService.getStateAt('actor-1', 'Actor', new Date(), (s) => s)
      ).rejects.toThrow(SnapshotError);
    });

    it('should handle actor lookup failure gracefully', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(new Error('Database connection failed'));

      await expect(eventService.getActorHistory('actor-1')).rejects.toThrow();
    });
  });
});
