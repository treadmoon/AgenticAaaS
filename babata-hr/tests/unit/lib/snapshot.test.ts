// Snapshot Store Unit Tests - BabataHR

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SnapshotStore, Snapshot, CreateSnapshotOptions } from '../../../src/lib/snapshot.js';
import { SnapshotError } from '../../../src/lib/errors.js';

// Mock Prisma client
function createMockPrisma() {
  return {
    snapshot: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn()
    }
  };
}

// Test fixtures
const mockSnapshotRecord = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  aggregateId: '660e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  state: { name: 'John Doe', status: 'ACTIVE' },
  version: 5,
  validUntil: null,
  createdAt: new Date('2024-01-01T00:00:00Z')
};

const mockSnapshot: Snapshot = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  aggregateId: '660e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  state: { name: 'John Doe', status: 'ACTIVE' },
  version: 5,
  validUntil: null,
  createdAt: new Date('2024-01-01T00:00:00Z')
};

describe('SnapshotStore', () => {
  let snapshotStore: SnapshotStore;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    snapshotStore = new SnapshotStore(mockPrisma as any);
    vi.clearAllMocks();
  });

  // ============================================================================
  // save Tests
  // ============================================================================

  describe('save', () => {
    it('should create snapshot when none exists for aggregate', async () => {
      const newSnapshot = { ...mockSnapshotRecord, version: 1 };
      mockPrisma.snapshot.upsert.mockResolvedValue(newSnapshot);

      const options: CreateSnapshotOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        state: { name: 'John Doe', status: 'ACTIVE' },
        version: 1
      };

      const result = await snapshotStore.save(options);

      expect(mockPrisma.snapshot.upsert).toHaveBeenCalledWith({
        where: {
          aggregateId_aggregateType: {
            aggregateId: '660e8400-e29b-41d4-a716-446655440000',
            aggregateType: 'Actor'
          }
        },
        create: expect.objectContaining({
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          aggregateType: 'Actor',
          state: { name: 'John Doe', status: 'ACTIVE' },
          version: 1,
          validUntil: null
        }),
        update: expect.objectContaining({
          state: { name: 'John Doe', status: 'ACTIVE' },
          version: 1,
          validUntil: null
        })
      });
      expect(result.version).toBe(1);
    });

    it('should update snapshot when one already exists', async () => {
      const updatedSnapshot = { ...mockSnapshotRecord, version: 6 };
      mockPrisma.snapshot.upsert.mockResolvedValue(updatedSnapshot);

      const options: CreateSnapshotOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        state: { name: 'Jane Doe', status: 'ACTIVE' },
        version: 6
      };

      const result = await snapshotStore.save(options);

      expect(result.version).toBe(6);
      expect(mockPrisma.snapshot.upsert).toHaveBeenCalledTimes(1);
    });

    it('should save snapshot with validUntil date', async () => {
      const validUntil = new Date('2024-12-31');
      const snapshotWithValidUntil = { ...mockSnapshotRecord, validUntil };
      mockPrisma.snapshot.upsert.mockResolvedValue(snapshotWithValidUntil);

      const options: CreateSnapshotOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        state: { name: 'John Doe' },
        version: 1,
        validUntil
      };

      const result = await snapshotStore.save(options);

      expect(result.validUntil).toEqual(validUntil);
    });

    it('should throw SnapshotError when database operation fails', async () => {
      mockPrisma.snapshot.upsert.mockRejectedValue(new Error('Database connection failed'));

      const options: CreateSnapshotOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        state: { name: 'John Doe' },
        version: 1
      };

      await expect(snapshotStore.save(options)).rejects.toThrow(SnapshotError);
      await expect(snapshotStore.save(options)).rejects.toThrow('Failed to save snapshot');
    });

    it('should handle non-Error rejection in save', async () => {
      mockPrisma.snapshot.upsert.mockRejectedValue('string error');

      const options: CreateSnapshotOptions = {
        aggregateId: '660e8400-e29b-41d4-a716-446655440000',
        aggregateType: 'Actor',
        state: { name: 'John Doe' },
        version: 1
      };

      await expect(snapshotStore.save(options)).rejects.toThrow(SnapshotError);
    });
  });

  // ============================================================================
  // getLatest Tests
  // ============================================================================

  describe('getLatest', () => {
    it('should return latest valid snapshot for aggregate', async () => {
      mockPrisma.snapshot.findFirst.mockResolvedValue(mockSnapshotRecord);

      const result = await snapshotStore.getLatest(
        '660e8400-e29b-41d4-a716-446655440000',
        'Actor'
      );

      expect(mockPrisma.snapshot.findFirst).toHaveBeenCalledWith({
        where: {
          aggregateId: '660e8400-e29b-41d4-a716-446655440000',
          aggregateType: 'Actor',
          OR: [
            { validUntil: null },
            { validUntil: { gt: expect.any(Date) } }
          ]
        },
        orderBy: { version: 'desc' }
      });
      expect(result).toEqual({
        id: mockSnapshot.id,
        aggregateId: mockSnapshot.aggregateId,
        aggregateType: mockSnapshot.aggregateType,
        state: mockSnapshot.state,
        version: mockSnapshot.version,
        validUntil: mockSnapshot.validUntil,
        createdAt: mockSnapshot.createdAt
      });
    });

    it('should return null when no valid snapshot exists', async () => {
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);

      const result = await snapshotStore.getLatest(
        'non-existent-id',
        'Actor'
      );

      expect(result).toBeNull();
    });

    it('should return snapshot with validUntil in the future', async () => {
      const futureDate = new Date('2099-12-31');
      const snapshotWithFutureExpiry = { ...mockSnapshotRecord, validUntil: futureDate };
      mockPrisma.snapshot.findFirst.mockResolvedValue(snapshotWithFutureExpiry);

      const result = await snapshotStore.getLatest(
        '660e8400-e29b-41d4-a716-446655440000',
        'Actor'
      );

      expect(result?.validUntil).toEqual(futureDate);
    });

    it('should return null when only expired snapshots exist', async () => {
      const expiredDate = new Date('2020-01-01');
      const expiredSnapshot = { ...mockSnapshotRecord, validUntil: expiredDate };
      // findFirst will be called twice - first to check if there's a valid one, then
      // since OR condition with validUntil: { gt: new Date() } won't match expired
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);

      const result = await snapshotStore.getLatest(
        '660e8400-e29b-41d4-a716-446655440000',
        'Actor'
      );

      expect(result).toBeNull();
    });

    it('should throw SnapshotError when database operation fails', async () => {
      mockPrisma.snapshot.findFirst.mockRejectedValue(new Error('Database error'));

      await expect(
        snapshotStore.getLatest('660e8400-e29b-41d4-a716-446655440000', 'Actor')
      ).rejects.toThrow(SnapshotError);
      await expect(
        snapshotStore.getLatest('660e8400-e29b-41d4-a716-446655440000', 'Actor')
      ).rejects.toThrow('Failed to get snapshot');
    });

    it('should handle non-Error rejection in getLatest', async () => {
      mockPrisma.snapshot.findFirst.mockRejectedValue(123);

      await expect(
        snapshotStore.getLatest('660e8400-e29b-41d4-a716-446655440000', 'Actor')
      ).rejects.toThrow(SnapshotError);
    });
  });

  // ============================================================================
  // invalidate Tests
  // ============================================================================

  describe('invalidate', () => {
    it('should invalidate all snapshots for an aggregate', async () => {
      mockPrisma.snapshot.updateMany.mockResolvedValue({ count: 3 });

      await snapshotStore.invalidate('660e8400-e29b-41d4-a716-446655440000');

      expect(mockPrisma.snapshot.updateMany).toHaveBeenCalledWith({
        where: { aggregateId: '660e8400-e29b-41d4-a716-446655440000' },
        data: { validUntil: expect.any(Date) }
      });
    });

    it('should not throw when no snapshots exist to invalidate', async () => {
      mockPrisma.snapshot.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        snapshotStore.invalidate('non-existent-id')
      ).resolves.not.toThrow();
    });

    it('should throw SnapshotError when database operation fails', async () => {
      mockPrisma.snapshot.updateMany.mockRejectedValue(new Error('Database error'));

      await expect(
        snapshotStore.invalidate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow(SnapshotError);
      await expect(
        snapshotStore.invalidate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow('Failed to invalidate snapshots');
    });

    it('should handle non-Error rejection in invalidate', async () => {
      mockPrisma.snapshot.updateMany.mockRejectedValue('string error');

      await expect(
        snapshotStore.invalidate('660e8400-e29b-41d4-a716-446655440000')
      ).rejects.toThrow(SnapshotError);
    });
  });

  // ============================================================================
  // cleanupExpired Tests
  // ============================================================================

  describe('cleanupExpired', () => {
    it('should delete expired snapshots and return count', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 5 });

      const result = await snapshotStore.cleanupExpired();

      expect(mockPrisma.snapshot.deleteMany).toHaveBeenCalledWith({
        where: {
          validUntil: {
            lt: expect.any(Date)
          }
        }
      });
      expect(result).toBe(5);
    });

    it('should return 0 when no expired snapshots exist', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 0 });

      const result = await snapshotStore.cleanupExpired();

      expect(result).toBe(0);
    });

    it('should throw SnapshotError when database operation fails', async () => {
      mockPrisma.snapshot.deleteMany.mockRejectedValue(new Error('Database error'));

      await expect(snapshotStore.cleanupExpired()).rejects.toThrow(SnapshotError);
      await expect(snapshotStore.cleanupExpired()).rejects.toThrow('Failed to cleanup expired snapshots');
    });

    it('should handle non-Error rejection in cleanupExpired', async () => {
      mockPrisma.snapshot.deleteMany.mockRejectedValue({ code: 'ERR' });

      await expect(snapshotStore.cleanupExpired()).rejects.toThrow(SnapshotError);
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('edge cases', () => {
    it('should handle complex state objects', async () => {
      const complexState = {
        nested: { deep: { value: 42 } },
        array: [{ id: '1' }, { id: '2' }],
        nullValue: null,
        booleanValue: true
      };
      const snapshotWithComplexState = { ...mockSnapshotRecord, state: complexState };
      mockPrisma.snapshot.findFirst.mockResolvedValue(snapshotWithComplexState);

      const result = await snapshotStore.getLatest('aggregate-id', 'Actor');

      expect(result?.state).toEqual(complexState);
    });

    it('should handle different aggregate types', async () => {
      const actorSnapshot = { ...mockSnapshotRecord, aggregateType: 'Actor' };
      const positionSnapshot = { ...mockSnapshotRecord, aggregateType: 'Position' };

      mockPrisma.snapshot.findFirst
        .mockResolvedValueOnce(actorSnapshot)
        .mockResolvedValueOnce(positionSnapshot);

      const actorResult = await snapshotStore.getLatest('aggregate-1', 'Actor');
      const positionResult = await snapshotStore.getLatest('aggregate-2', 'Position');

      expect(actorResult?.aggregateType).toBe('Actor');
      expect(positionResult?.aggregateType).toBe('Position');
    });

    it('should preserve version ordering in getLatest', async () => {
      const version3 = { ...mockSnapshotRecord, version: 3 };
      const version5 = { ...mockSnapshotRecord, version: 5 };
      const version7 = { ...mockSnapshotRecord, version: 7 };
      mockPrisma.snapshot.findFirst.mockResolvedValue(version7);

      const result = await snapshotStore.getLatest('aggregate-id', 'Actor');

      expect(result?.version).toBe(7);
      expect(mockPrisma.snapshot.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { version: 'desc' }
        })
      );
    });
  });
});
