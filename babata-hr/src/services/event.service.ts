// Event Service - BabataHR
// Business logic for event sourcing and historical queries

import { PrismaClient } from '@prisma/client';
import { EventStore, Event } from '../lib/event-store.js';
import { SnapshotStore } from '../lib/snapshot.js';
import { NotFoundError } from '../lib/errors.js';

export interface ActorHistoryEntry {
  timestamp: Date;
  eventType: string;
  description: string;
  details: Record<string, unknown>;
}

export interface PositionHistoryEntry {
  timestamp: Date;
  eventType: string;
  description: string;
  details: Record<string, unknown>;
}

export interface SnapshotQuery {
  aggregateId: string;
  aggregateType: string;
  asOf?: Date;
}

export class EventService {
  private eventStore: EventStore;
  private snapshotStore: SnapshotStore;

  constructor(private prisma: PrismaClient) {
    this.eventStore = new EventStore(prisma);
    this.snapshotStore = new SnapshotStore(prisma);
  }

  /**
   * Get actor's employment history
   */
  async getActorHistory(
    actorId: string,
    options?: { from?: Date; to?: Date }
  ): Promise<ActorHistoryEntry[]> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: actorId }
    });

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    const events = await this.eventStore.getEventsForAggregate(actorId, {
      fromTimestamp: options?.from,
      toTimestamp: options?.to
    });

    return events.map(event => this.formatActorHistoryEntry(event));
  }

  /**
   * Get position's change history
   */
  async getPositionHistory(
    positionId: string,
    options?: { from?: Date; to?: Date }
  ): Promise<PositionHistoryEntry[]> {
    const position = await this.prisma.position.findUnique({
      where: { id: positionId }
    });

    if (!position) {
      throw new NotFoundError('Position', positionId);
    }

    const events = await this.eventStore.getEventsForAggregate(positionId, {
      fromTimestamp: options?.from,
      toTimestamp: options?.to
    });

    return events.map(event => this.formatPositionHistoryEntry(event));
  }

  /**
   * Get state at a specific point in time using snapshot + events
   */
  async getStateAt<T>(
    aggregateId: string,
    aggregateType: string,
    asOf: Date,
    reducer: (state: T | null, event: Event) => T
  ): Promise<{ state: T; snapshot?: unknown; events: Event[] }> {
    const snapshot = await this.snapshotStore.getLatest(aggregateId, aggregateType);

    let state: T | null = null;
    let eventsToReplay: Event[];

    if (snapshot && snapshot.validUntil && snapshot.validUntil > asOf) {
      state = snapshot.state as T;
      eventsToReplay = await this.eventStore.getEventsForAggregate(aggregateId, {
        fromTimestamp: snapshot.createdAt,
        toTimestamp: asOf
      });
    } else {
      eventsToReplay = await this.eventStore.getEventsForAggregate(aggregateId, {
        toTimestamp: asOf
      });
    }

    state = eventsToReplay.reduce<T | null>(reducer, state);

    return {
      state: state as T,
      snapshot: snapshot ?? undefined,
      events: eventsToReplay
    };
  }

  /**
   * Reconstruct actor state at a specific time
   */
  async getActorStateAt(
    actorId: string,
    asOf: Date
  ): Promise<{
    state: {
      id: string;
      name: string;
      email: string;
      status: string;
      positionId: string | null;
    } | null;
    events: Event[];
  }> {
    return this.getStateAt(
      actorId,
      'Actor',
      asOf,
      (state, event) => {
        switch (event.eventType) {
          case 'ActorAssigned':
            return {
              ...(state ?? { id: actorId, name: '', email: '', status: '', positionId: null }),
              id: actorId,
              positionId: event.payload.positionId as string
            };
          case 'ActorTransferred':
            return {
              ...(state ?? { id: actorId, name: '', email: '', status: '', positionId: null }),
              id: actorId,
              positionId: event.payload.toPositionId as string
            };
          case 'ActorTerminated':
            return {
              ...(state ?? { id: actorId, name: '', email: '', status: '', positionId: null }),
              id: actorId,
              positionId: null,
              status: 'TERMINATED'
            };
          default:
            return state ?? { id: actorId, name: '', email: '', status: '', positionId: null };
        }
      }
    ) as Promise<{
      state: { id: string; name: string; email: string; status: string; positionId: string | null } | null;
      events: Event[];
    }>;
  }

  /**
   * Get events by type for analytics
   */
  async getEventsByType(
    eventType: string,
    options?: { limit?: number; from?: Date }
  ): Promise<Event[]> {
    return this.eventStore.getEventsByType(eventType, {
      limit: options?.limit,
      fromTimestamp: options?.from
    });
  }

  /**
   * Get all events for an aggregate
   */
  async getEventsForAggregate(
    aggregateId: string,
    options?: { from?: Date; to?: Date }
  ): Promise<Event[]> {
    return this.eventStore.getEventsForAggregate(aggregateId, {
      fromTimestamp: options?.from,
      toTimestamp: options?.to
    });
  }

  private formatActorHistoryEntry(event: Event): ActorHistoryEntry {
    let description: string;
    let details: Record<string, unknown> = {};

    switch (event.eventType) {
      case 'ActorAssigned':
        description = `Assigned to position: ${event.payload.positionTitle}`;
        details = {
          positionId: event.payload.positionId,
          nodeName: event.payload.nodeName
        };
        break;
      case 'ActorTransferred':
        description = `Transferred from ${event.payload.fromPositionTitle} to ${event.payload.toPositionTitle}`;
        details = {
          fromPositionId: event.payload.fromPositionId,
          toPositionId: event.payload.toPositionId
        };
        break;
      case 'ActorTerminated':
        description = `Terminated (${event.payload.exitType})`;
        details = {
          exitType: event.payload.exitType,
          terminatedAt: event.payload.terminatedAt
        };
        break;
      default:
        description = event.eventType;
        details = event.payload as Record<string, unknown>;
    }

    return {
      timestamp: event.timestamp,
      eventType: event.eventType,
      description,
      details
    };
  }

  private formatPositionHistoryEntry(event: Event): PositionHistoryEntry {
    let description: string;
    let details: Record<string, unknown> = {};

    switch (event.eventType) {
      case 'CompPackageUpdated':
        description = `Compensation package updated to ${event.payload.newCompPackageName}`;
        details = {
          oldCompPackageId: event.payload.oldCompPackageId,
          newCompPackageId: event.payload.newCompPackageId,
          newAnnualCost: event.payload.newAnnualCost
        };
        break;
      default:
        description = event.eventType;
        details = event.payload as Record<string, unknown>;
    }

    return {
      timestamp: event.timestamp,
      eventType: event.eventType,
      description,
      details
    };
  }
}
