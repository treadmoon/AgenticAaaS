// Event Store Implementation for Event Sourcing
// Follows Temporal Traceability principle (Constitution III)

import { PrismaClient, Prisma } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { EventStoreError } from './errors.js';

export interface Event<T = Record<string, unknown>> {
  id: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  payload: T;
  metadata?: Record<string, unknown>;
  timestamp: Date;
  version: number;
}

export interface CreateEventOptions<T = Record<string, unknown>> {
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  payload: T;
  metadata?: Record<string, unknown>;
}

export class EventStore {
  constructor(private prisma: PrismaClient) {}

  /**
   * Append a new event to the event store
   * Events are immutable - only INSERT, never UPDATE/DELETE
   */
  async append<T = Record<string, unknown>>(
    options: CreateEventOptions<T>
  ): Promise<Event<T>> {
    const { aggregateId, aggregateType, eventType, payload, metadata } = options;

    try {
      // Get current version for optimistic concurrency
      const lastEvent = await this.prisma.eventStore.findFirst({
        where: { aggregateId },
        orderBy: { version: 'desc' }
      });

      const version = (lastEvent?.version ?? 0) + 1;

      const event = await this.prisma.eventStore.create({
        data: {
          id: uuidv4(),
          aggregateId,
          aggregateType,
          eventType,
          payload: payload as Prisma.InputJsonValue,
          metadata: metadata as Prisma.InputJsonValue | undefined,
          version,
          timestamp: new Date()
        }
      });

      return this.mapToEvent(event);
    } catch (error) {
      throw new EventStoreError('Failed to append event', {
        cause: error instanceof Error ? error.message : String(error)
      });
    }
  }

  /**
   * Get all events for an aggregate in chronological order
   */
  async getEventsForAggregate(
    aggregateId: string,
    options?: { fromTimestamp?: Date; toTimestamp?: Date }
  ): Promise<Event[]> {
    try {
      const where: Prisma.EventStoreWhereInput = { aggregateId };

      if (options?.fromTimestamp) {
        where.timestamp = { ...where.timestamp as object, gte: options.fromTimestamp };
      }
      if (options?.toTimestamp) {
        where.timestamp = { ...where.timestamp as object, lte: options.toTimestamp };
      }

      const events = await this.prisma.eventStore.findMany({
        where,
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });

      return events.map(this.mapToEvent);
    } catch (error) {
      throw new EventStoreError('Failed to get events for aggregate', {
        cause: error instanceof Error ? error.message : String(error),
        aggregateId
      });
    }
  }

  /**
   * Get events by type across all aggregates
   */
  async getEventsByType(
    eventType: string,
    options?: { limit?: number; fromTimestamp?: Date }
  ): Promise<Event[]> {
    try {
      const events = await this.prisma.eventStore.findMany({
        where: {
          eventType,
          ...(options?.fromTimestamp && { timestamp: { gte: options.fromTimestamp } })
        },
        orderBy: { timestamp: 'desc' },
        take: options?.limit
      });

      return events.map(this.mapToEvent);
    } catch (error) {
      throw new EventStoreError('Failed to get events by type', {
        cause: error instanceof Error ? error.message : String(error),
        eventType
      });
    }
  }

  /**
   * Reconstruct aggregate state by replaying all events
   * This is used when no valid snapshot exists
   */
  async replay<T>(
    aggregateId: string,
    reducer: (state: T | null, event: Event) => T
  ): Promise<{ state: T; events: Event[] }> {
    const events = await this.getEventsForAggregate(aggregateId);
    const state = events.reduce<T | null>(reducer, null);

    return {
      state: state as T,
      events
    };
  }

  private mapToEvent<T = Record<string, unknown>>(
    record: Awaited<ReturnType<PrismaClient['eventStore']['findFirst']>> extends infer T
      ? T extends null
        ? never
        : T
      : never
  ): Event<T> {
    return {
      id: record.id,
      aggregateId: record.aggregateId,
      aggregateType: record.aggregateType,
      eventType: record.eventType,
      payload: record.payload as T,
      metadata: record.metadata as Record<string, unknown> | undefined,
      timestamp: record.timestamp,
      version: record.version
    };
  }
}
