// Snapshot Implementation for Event Sourcing
// Provides efficient state reconstruction with configurable validity period

import { PrismaClient, Prisma } from '@prisma/client';
import { SnapshotError } from './errors.js';

export interface Snapshot<T = Record<string, unknown>> {
  id: string;
  aggregateId: string;
  aggregateType: string;
  state: T;
  version: number;
  validUntil: Date | null;
  createdAt: Date;
}

export interface CreateSnapshotOptions<T = Record<string, unknown>> {
  aggregateId: string;
  aggregateType: string;
  state: T;
  version: number;
  validUntil?: Date;
}

export class SnapshotStore {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create or update a snapshot for an aggregate
   * Uses upsert to handle both create and update
   */
  async save<T = Record<string, unknown>>(
    options: CreateSnapshotOptions<T>
  ): Promise<Snapshot<T>> {
    const { aggregateId, aggregateType, state, version, validUntil } = options;

    try {
      const snapshot = await this.prisma.snapshot.upsert({
        where: {
          aggregateId_aggregateType: {
            aggregateId,
            aggregateType
          }
        },
        create: {
          id: crypto.randomUUID(),
          aggregateId,
          aggregateType,
          state: state as Prisma.InputJsonValue,
          version,
          validUntil: validUntil ?? null,
          createdAt: new Date()
        },
        update: {
          state: state as Prisma.InputJsonValue,
          version,
          validUntil: validUntil ?? null
        }
      });

      return this.mapToSnapshot<T>(snapshot);
    } catch (error) {
      throw new SnapshotError('Failed to save snapshot', {
        cause: error instanceof Error ? error.message : String(error),
        aggregateId
      });
    }
  }

  /**
   * Get the latest valid snapshot for an aggregate
   * Returns null if no valid snapshot exists
   */
  async getLatest<T = Record<string, unknown>>(
    aggregateId: string,
    aggregateType: string
  ): Promise<Snapshot<T> | null> {
    try {
      const snapshot = await this.prisma.snapshot.findFirst({
        where: {
          aggregateId,
          aggregateType,
          OR: [
            { validUntil: null },
            { validUntil: { gt: new Date() } }
          ]
        },
        orderBy: { version: 'desc' }
      });

      if (!snapshot) {
        return null;
      }

      return this.mapToSnapshot<T>(snapshot);
    } catch (error) {
      throw new SnapshotError('Failed to get snapshot', {
        cause: error instanceof Error ? error.message : String(error),
        aggregateId
      });
    }
  }

  /**
   * Invalidate all snapshots for an aggregate
   * Used when rebuilding is necessary
   */
  async invalidate(aggregateId: string): Promise<void> {
    try {
      await this.prisma.snapshot.updateMany({
        where: { aggregateId },
        data: { validUntil: new Date() }
      });
    } catch (error) {
      throw new SnapshotError('Failed to invalidate snapshots', {
        cause: error instanceof Error ? error.message : String(error),
        aggregateId
      });
    }
  }

  /**
   * Clean up expired snapshots
   * Should be run periodically as a maintenance task
   */
  async cleanupExpired(): Promise<number> {
    try {
      const result = await this.prisma.snapshot.deleteMany({
        where: {
          validUntil: {
            lt: new Date()
          }
        }
      });

      return result.count;
    } catch (error) {
      throw new SnapshotError('Failed to cleanup expired snapshots', {
        cause: error instanceof Error ? error.message : String(error)
      });
    }
  }

  private mapToSnapshot<T = Record<string, unknown>>(record: {
    id: string;
    aggregateId: string;
    aggregateType: string;
    state: Prisma.JsonValue;
    version: number;
    validUntil: Date | null;
    createdAt: Date;
  }): Snapshot<T> {
    return {
      id: record.id,
      aggregateId: record.aggregateId,
      aggregateType: record.aggregateType,
      state: record.state as T,
      version: record.version,
      validUntil: record.validUntil,
      createdAt: record.createdAt
    };
  }
}
