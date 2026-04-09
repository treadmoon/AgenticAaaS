// Event Store Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventStore, Event, CreateEventOptions } from '../../../src/lib/event-store.js';
import { EventStoreError } from '../../../src/lib/errors.js';

// Mock uuid
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mocked-uuid-v4')
}));

// Mock Prisma client
function createMockPrisma() {
  return {
    eventStore: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn()
    }
  };
}

// Test fixtures
const mockEventRecord = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  aggregateId: '660e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  eventType: 'ACTOR_CREATED',
  payload: { name: 'John Doe', email: 'john@example.com' },
  metadata: { correlationId: 'corr-123' },
  timestamp: new Date('2024-01-01T00:00:00Z'),
  version: 1
};

const mockEvent: Event = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  aggregateId: '660e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  eventType: 'ACTOR_CREATED',
  payload: { name: 'John Doe', email: 'john@example.com' },
  metadata: { correlationId: 'corr-123' },
  timestamp: new Date('2024-01-01T00:00:00Z'),
  version: 1
};

describe('EventStore', () => {
  let eventStore: EventStore;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    eventStore = new EventStore(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // append Tests
  // ============================================================================

  describe('append', () => {
    it('should append event with version 1 when no previous events exist', async () => {
      mockPrisma.eventStore.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.create.mockResolvedValue(mockEventRecord);

      const options: CreateEventOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        eventType: 'ACTOR_CREATED',
        payload: { name: 'John Doe', email: 'john@example.com' }
      };

      const result = await eventStore.append(options);

      expect(mockPrisma.eventStore.findFirst).toHaveBeenCalledWith({
        where: { aggregateId: '660e8400-e29b-41d4-a716-446655440000' },
        orderBy: { version: 'desc' }
      });
      expect(mockPrisma.eventStore.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: 'mocked-uuid-v4',
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          aggregateType: 'Actor',
          eventType: 'ACTOR_CREATED',
          payload: { name: 'John Doe', email: 'john@example.com' },
          version: 1,
          timestamp: expect.any(Date)
        })
      });
      expect(result.id).toBe(mockEvent.id);
      expect(result.version).toBe(1);
    });

    it('should append event with incremented version when previous events exist', async () => {
      const existingEvent = { ...mockEventRecord, version: 5 };
      mockPrisma.eventStore.findFirst.mockResolvedValue(existingEvent);
      mockPrisma.eventStore.create.mockResolvedValue({
        ...mockEventRecord,
        version: 6
      });

      const options: CreateEventOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        eventType: 'ACTOR_UPDATED',
        payload: { name: 'Jane Doe' }
      };

      const result = await eventStore.append(options);

      expect(mockPrisma.eventStore.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          version: 6
        })
      });
      expect(result.version).toBe(6);
    });

    it('should append event with metadata', async () => {
      mockPrisma.eventStore.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.create.mockResolvedValue(mockEventRecord);

      const options: CreateEventOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        eventType: 'ACTOR_CREATED',
        payload: { name: 'John Doe' },
        metadata: { correlationId: 'corr-123', userId: 'user-456' }
      };

      await eventStore.append(options);

      expect(mockPrisma.eventStore.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: { correlationId: 'corr-123', userId: 'user-456' }
        })
      });
    });

    it('should throw EventStoreError when database operation fails', async () => {
      mockPrisma.eventStore.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.create.mockRejectedValue(new Error('Database connection failed'));

      const options: CreateEventOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        eventType: 'ACTOR_CREATED',
        payload: { name: 'John Doe' }
      };

      await expect(eventStore.append(options)).rejects.toThrow(EventStoreError);
      await expect(eventStore.append(options)).rejects.toThrow('Failed to append event');
    });

    it('should handle non-Error rejection in append', async () => {
      mockPrisma.eventStore.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.create.mockRejectedValue('string error');

      const options: CreateEventOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        eventType: 'ACTOR_CREATED',
        payload: { name: 'John Doe' }
      };

      await expect(eventStore.append(options)).rejects.toThrow(EventStoreError);
    });
  });

  // ============================================================================
  // getEventsForAggregate Tests
  // ============================================================================

  describe('getEventsForAggregate', () => {
    it('should return all events for aggregate in chronological order', async () => {
      const events = [
        { ...mockEventRecord, version: 1 },
        { ...mockEventRecord, id: 'event-2', version: 2 }
      ];
      mockPrisma.eventStore.findMany.mockResolvedValue(events);

      const result = await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000');

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: { aggregateId: '660e8400-e29b-41d4-a716-446655440000' },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should filter events by fromTimestamp', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);
      const fromDate = new Date('2024-06-01');

      await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000', {
        fromTimestamp: fromDate
      });

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          timestamp: { gte: fromDate }
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
    });

    it('should filter events by toTimestamp', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);
      const toDate = new Date('2024-06-30');

      await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000', {
        toTimestamp: toDate
      });

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          timestamp: { lte: toDate }
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
    });

    it('should filter events by both fromTimestamp and toTimestamp', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);
      const fromDate = new Date('2024-06-01');
      const toDate = new Date('2024-06-30');

      await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000', {
        fromTimestamp: fromDate,
        toTimestamp: toDate
      });

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          timestamp: { gte: fromDate, lte: toDate }
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
    });

    it('should return empty array when no events exist', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const result = await eventStore.getEventsForAggregate('non-existent-id');

      expect(result).toEqual([]);
    });

    it('should throw EventStoreError when database operation fails', async () => {
      mockPrisma.eventStore.findMany.mockRejectedValue(new Error('Database error'));

      await expect(
        eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow(EventStoreError);
      await expect(
        eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow('Failed to get events for aggregate');
    });

    it('should handle non-Error rejection in getEventsForAggregate', async () => {
      mockPrisma.eventStore.findMany.mockRejectedValue(123);

      await expect(
        eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow(EventStoreError);
    });
  });

  // ============================================================================
  // getEventsByType Tests
  // ============================================================================

  describe('getEventsByType', () => {
    it('should return events by type in descending order', async () => {
      const events = [
        { ...mockEventRecord, eventType: 'ACTOR_CREATED' },
        { ...mockEventRecord, id: 'event-2', eventType: 'ACTOR_CREATED' }
      ];
      mockPrisma.eventStore.findMany.mockResolvedValue(events);

      const result = await eventStore.getEventsByType('ACTOR_CREATED');

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: { eventType: 'ACTOR_CREATED' },
        orderBy: { timestamp: 'desc' }
      });
      expect(result).toHaveLength(2);
    });

    it('should limit results when limit option provided', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([mockEventRecord]);

      await eventStore.getEventsByType('ACTOR_CREATED', { limit: 10 });

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: { eventType: 'ACTOR_CREATED' },
        orderBy: { timestamp: 'desc' },
        take: 10
      });
    });

    it('should filter by fromTimestamp when provided', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);
      const fromDate = new Date('2024-06-01');

      await eventStore.getEventsByType('ACTOR_CREATED', { fromTimestamp: fromDate });

      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          eventType: 'ACTOR_CREATED',
          timestamp: { gte: fromDate }
        },
        orderBy: { timestamp: 'desc' }
      });
    });

    it('should throw EventStoreError when database operation fails', async () => {
      mockPrisma.eventStore.findMany.mockRejectedValue(new Error('Database error'));

      await expect(
        eventStore.getEventsByType('ACTOR_CREATED')
      ).rejects.toThrow(EventStoreError);
      await expect(
        eventStore.getEventsByType('ACTOR_CREATED')
      ).rejects.toThrow('Failed to get events by type');
    });

    it('should handle non-Error rejection in getEventsByType', async () => {
      mockPrisma.eventStore.findMany.mockRejectedValue({ code: 'ERR' });

      await expect(
        eventStore.getEventsByType('ACTOR_CREATED')
      ).rejects.toThrow(EventStoreError);
    });
  });

  // ============================================================================
  // replay Tests
  // ============================================================================

  describe('replay', () => {
    it('should reconstruct aggregate state by replaying events', async () => {
      const events = [
        { ...mockEventRecord, eventType: 'ACTOR_CREATED', version: 1, payload: { count: 0 } },
        { ...mockEventRecord, id: 'event-2', version: 2, payload: { count: 1 } },
        { ...mockEventRecord, id: 'event-3', version: 3, payload: { count: 2 } }
      ];
      mockPrisma.eventStore.findMany.mockResolvedValue(events);

      const reducer = (state: { count: number } | null, event: Event) => {
        return { count: (state?.count ?? 0) + (event.payload as { count: number }).count };
      };

      const result = await eventStore.replay<{ count: number }>(
        '660e8400-e29b-41d4-a716-446655440000',
        reducer
      );

      expect(result.state).toEqual({ count: 3 });
      expect(result.events).toHaveLength(3);
    });

    it('should return null state when no events exist', async () => {
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const reducer = (state: string | null, event: Event) => {
        return state ? state + event.eventType : event.eventType;
      };

      const result = await eventStore.replay<string>('non-existent-id', reducer);

      // reduce on empty array returns initial value (null)
      expect(result.state).toBe(null);
      expect(result.events).toEqual([]);
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('edge cases', () => {
    it('should handle events with null metadata', async () => {
      const eventWithNullMetadata = { ...mockEventRecord, metadata: null };
      mockPrisma.eventStore.findMany.mockResolvedValue([eventWithNullMetadata]);

      const result = await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000');

      // Prisma returns null for nullable fields, which remains null (not converted to undefined)
      expect(result[0].metadata).toBeNull();
    });

    it('should handle complex payload objects', async () => {
      const complexPayload = {
        nested: { deep: { value: true } },
        array: [1, 2, 3],
        nullValue: null,
        stringValue: 'test'
      };
      mockPrisma.eventStore.findMany.mockResolvedValue([{
        ...mockEventRecord,
        payload: complexPayload
      }]);

      const result = await eventStore.getEventsForAggregate('660e8400-e29b-41d4-a716-446655440000');

      expect(result[0].payload).toEqual(complexPayload);
    });

    it('should handle different aggregate types', async () => {
      const actorEvent = { ...mockEventRecord, aggregateType: 'Actor' };
      const positionEvent = { ...mockEventRecord, id: 'event-2', aggregateType: 'Position' };
      mockPrisma.eventStore.findMany.mockResolvedValue([actorEvent, positionEvent]);

      const result = await eventStore.getEventsForAggregate('aggregate-id');

      expect(result[0].aggregateType).toBe('Actor');
      expect(result[1].aggregateType).toBe('Position');
    });
  });
});
