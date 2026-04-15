// Snapshot Service - BabataHR
// Provides time-travel queries using snapshots and event replay

import { PrismaClient } from '@prisma/client';
import { SnapshotStore, Snapshot } from '../lib/snapshot.js';
import { EventStore, Event } from '../lib/event-store.js';
import { NotFoundError } from '../lib/errors.js';

export interface SnapshotQuery {
  aggregateId: string;
  aggregateType: string;
  asOf?: Date;
  version?: number;
}

export interface TimeTravelResult<T> {
  state: T;
  snapshot?: Snapshot<T>;
  events: Event[];
  reconstructedAt: Date;
}

export class SnapshotService {
  private snapshotStore: SnapshotStore;
  private eventStore: EventStore;

  constructor(private prisma: PrismaClient) {
    this.snapshotStore = new SnapshotStore(prisma);
    this.eventStore = new EventStore(prisma);
  }

  /**
   * Create a snapshot for an aggregate
   */
  async createSnapshot<T>(
    aggregateId: string,
    aggregateType: string,
    state: T,
    version: number,
    validUntil?: Date
  ): Promise<Snapshot<T>> {
    return this.snapshotStore.save({
      aggregateId,
      aggregateType,
      state,
      version,
      validUntil
    });
  }

  /**
   * Get the state of an aggregate at a specific point in time
   */
  async getStateAt<T>(
    aggregateId: string,
    aggregateType: string,
    asOf: Date,
    reducer: (state: T | null, event: Event) => T
  ): Promise<TimeTravelResult<T>> {
    const snapshot = await this.snapshotStore.getLatest<T>(aggregateId, aggregateType);

    let state: T | null = null;
    let eventsToReplay: Event[];

    if (snapshot && snapshot.createdAt <= asOf) {
      if (snapshot.validUntil && snapshot.validUntil > asOf) {
        state = snapshot.state;
        eventsToReplay = [];
      } else {
        state = snapshot.state;
        eventsToReplay = await this.eventStore.getEventsForAggregate(aggregateId, {
          fromTimestamp: snapshot.createdAt,
          toTimestamp: asOf
        });
      }
    } else {
      eventsToReplay = await this.eventStore.getEventsForAggregate(aggregateId, {
        toTimestamp: asOf
      });
    }

    state = eventsToReplay.reduce<T | null>(reducer, state);

    return {
      state: state as T,
      snapshot: snapshot ?? undefined,
      events: eventsToReplay,
      reconstructedAt: new Date()
    };
  }

  /**
   * Get actor state at a specific time
   */
  async getActorStateAt(
    actorId: string,
    asOf: Date
  ): Promise<TimeTravelResult<{
    id: string;
    name: string;
    email: string;
    status: string;
    positionId: string | null;
  }>> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: actorId }
    });

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    const actorBase = {
      id: actorId,
      name: actor.name,
      email: actor.email,
      status: actor.status,
      positionId: actor.currentPositionId
    };

    type ActorState = typeof actorBase;

    const result = await this.getStateAt<ActorState>(
      actorId,
      'Actor',
      asOf,
      (state, event) => {
        const base = state ?? actorBase;

        switch (event.eventType) {
          case 'ActorAssigned':
            return {
              ...base,
              positionId: event.payload.positionId as string,
              status: 'ACTIVE'
            };
          case 'ActorTransferred':
            return {
              ...base,
              positionId: event.payload.toPositionId as string
            };
          case 'ActorTerminated':
            return {
              ...base,
              positionId: null,
              status: 'TERMINATED'
            };
          default:
            return base;
        }
      }
    );

    return {
      ...result,
      state: result.state ?? actorBase
    };
  }

  /**
   * Invalidate all snapshots for an aggregate (force rebuild)
   */
  async invalidateSnapshots(aggregateId: string): Promise<void> {
    await this.snapshotStore.invalidate(aggregateId);
  }

  /**
   * Clean up expired snapshots
   */
  async cleanupExpired(): Promise<number> {
    return this.snapshotStore.cleanupExpired();
  }

  /**
   * Get latest snapshot for an aggregate
   */
  async getLatestSnapshot<T>(
    aggregateId: string,
    aggregateType: string
  ): Promise<Snapshot<T> | null> {
    return this.snapshotStore.getLatest<T>(aggregateId, aggregateType);
  }

  /**
   * Get historical snapshots for an aggregate
   */
  async getSnapshotHistory(
    aggregateId: string,
    aggregateType: string,
    options?: { limit?: number }
  ): Promise<Snapshot<unknown>[]> {
    const snapshots = await this.prisma.snapshot.findMany({
      where: {
        aggregateId,
        aggregateType
      },
      orderBy: { version: 'desc' },
      take: options?.limit ?? 10
    });

    return snapshots.map(s => ({
      id: s.id,
      aggregateId: s.aggregateId,
      aggregateType: s.aggregateType,
      state: s.state,
      version: s.version,
      validUntil: s.validUntil,
      createdAt: s.createdAt
    }));
  }
}
