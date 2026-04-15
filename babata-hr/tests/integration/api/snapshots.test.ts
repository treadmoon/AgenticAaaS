// Snapshots API Integration Tests - BabataHR
// Full request-response cycle tests for Snapshot endpoints

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { snapshotsRouter } from '../../../src/api/routes/snapshots.js';
import { createMockPrisma, createMockActor, createMockPosition, createMockSnapshot, MockPrisma } from '../helpers.js';

// ============================================================================
// Tests
// ============================================================================

describe('Snapshots API', () => {
  let app: FastifyInstance;
  let mockPrisma: MockPrisma;

  beforeEach(async () => {
    mockPrisma = createMockPrisma();

    const Fastify = (await import('fastify')).default;
    const { errorHandler } = await import('../../../src/api/middleware/error.js');

    app = Fastify({ logger: false });

    app.decorate('ctx', { prisma: mockPrisma } as any);
    app.setErrorHandler(errorHandler);

    await app.register(snapshotsRouter, { prefix: '/api/snapshots' });
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  // ==========================================================================
  // GET /api/snapshots/actor/:actorId - Get Actor State at Time / History
  // ==========================================================================

  describe('GET /api/snapshots/actor/:actorId', () => {
    it('should return actor state at specific time (asOf)', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const snapshot = createMockSnapshot({
        aggregateId: actor.id,
        aggregateType: 'Actor'
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.snapshot.findFirst.mockResolvedValue(snapshot as any);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const asOf = '2024-06-01T00:00:00Z';
      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}?asOf=${asOf}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.state).toBeDefined();
      expect(body.data.snapshot).toBeDefined();
      expect(body.data.snapshot.id).toBe(snapshot.id);
    });

    it('should return actor history when no asOf provided', async () => {
      const actor = createMockActor();
      const events = [
        {
          id: '990e8400-e29b-41d4-a716-446655440001',
          type: 'ActorAssigned',
          timestamp: new Date('2024-03-01T10:00:00Z'),
          payload: {
            actorId: actor.id,
            positionId: '660e8400-e29b-41d4-a716-446655440000',
            positionTitle: 'Software Engineer'
          }
        }
      ];

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.eventStore.findMany.mockResolvedValue(events as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.actorId).toBe(actor.id);
      expect(body.data.events).toHaveLength(1);
    });

    it('should filter actor history by date range', async () => {
      const actor = createMockActor();

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}?from=2024-01-01T00:00:00Z&to=2024-12-31T23:59:59Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: actor.id,
          timestamp: {
            gte: new Date('2024-01-01T00:00:00Z'),
            lte: new Date('2024-12-31T23:59:59Z')
          }
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
    });

    it('should return actor state with null snapshot when no snapshot exists', async () => {
      const actor = createMockActor();

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.snapshot.findUnique.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actor.id}?asOf=2020-01-01T00:00:00Z`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.snapshot).toBeNull();
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/snapshots/actor/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for invalid date format on asOf', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/snapshots/actor/550e8400-e29b-41d4-a716-446655440000?asOf=invalid-date'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // GET /api/snapshots/position/:positionId - Get Position History
  // ==========================================================================

  describe('GET /api/snapshots/position/:positionId', () => {
    it('should return position history', async () => {
      const position = createMockPosition();
      const events = [
        {
          id: 'bb0e8400-e29b-41d4-a716-446655440000',
          type: 'PositionCreated',
          timestamp: new Date('2024-01-01T09:00:00Z'),
          payload: {
            positionId: position.id,
            title: 'Software Engineer',
            nodeId: position.nodeId
          }
        }
      ];

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.eventStore.findMany.mockResolvedValue(events as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/position/${position.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.positionId).toBe(position.id);
      expect(body.data.events).toHaveLength(1);
    });

    it('should filter position history by date range', async () => {
      const position = createMockPosition();

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/position/${position.id}?from=2024-06-01T00:00:00Z&to=2024-06-30T23:59:59Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.eventStore.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: position.id,
          timestamp: {
            gte: new Date('2024-06-01T00:00:00Z'),
            lte: new Date('2024-06-30T23:59:59Z')
          }
        },
        orderBy: [{ timestamp: 'asc' }, { version: 'asc' }]
      });
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/snapshots/position/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // GET /api/snapshots/:aggregateType/:aggregateId - Get Snapshot History
  // ==========================================================================

  describe('GET /api/snapshots/:aggregateType/:aggregateId', () => {
    it('should return actor state at specific time for Actor aggregate', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const snapshot = createMockSnapshot({
        aggregateId: actor.id,
        aggregateType: 'Actor'
      });

      mockPrisma.actor.findUnique.mockResolvedValue(actor as any);
      mockPrisma.snapshot.findFirst.mockResolvedValue(null);
      mockPrisma.eventStore.findMany.mockResolvedValue([]);

      const asOf = '2024-06-01T00:00:00Z';
      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${actor.id}?asOf=${asOf}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.state.id).toBe(actor.id);
    });

    it('should return latest snapshot when asOf is provided for non-Actor aggregate', async () => {
      const position = createMockPosition();
      const snapshot = createMockSnapshot({
        aggregateId: position.id,
        aggregateType: 'Position'
      });

      mockPrisma.snapshot.findFirst.mockResolvedValue(snapshot as any);

      const asOf = '2024-06-01T00:00:00Z';
      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Position/${position.id}?asOf=${asOf}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.snapshot).toBeDefined();
      expect(body.data.snapshot.id).toBe(snapshot.id);
    });

    it('should return snapshot history when no asOf is provided', async () => {
      const actor = createMockActor();
      const snapshots = [createMockSnapshot({ aggregateId: actor.id, aggregateType: 'Actor' })];

      mockPrisma.snapshot.findMany.mockResolvedValue(snapshots as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
    });

    it('should respect limit parameter', async () => {
      const actor = createMockActor();

      mockPrisma.snapshot.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${actor.id}?limit=10`
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.snapshot.findMany).toHaveBeenCalledWith({
        where: {
          aggregateId: actor.id,
          aggregateType: 'Actor'
        },
        orderBy: { version: 'desc' },
        take: 10
      });
    });

    it('should return null snapshot when no snapshot exists', async () => {
      const position = createMockPosition();

      mockPrisma.snapshot.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Position/${position.id}?asOf=2020-01-01T00:00:00Z`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.snapshot).toBeNull();
    });
  });

  // ==========================================================================
  // POST /api/snapshots/cleanup - Cleanup Expired Snapshots
  // ==========================================================================

  describe('POST /api/snapshots/cleanup', () => {
    it('should cleanup expired snapshots and return count', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 5 });

      const response = await app.inject({
        method: 'POST',
        url: '/api/snapshots/cleanup'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.deletedCount).toBe(5);
    });

    it('should return zero when no snapshots to cleanup', async () => {
      mockPrisma.snapshot.deleteMany.mockResolvedValue({ count: 0 });

      const response = await app.inject({
        method: 'POST',
        url: '/api/snapshots/cleanup'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.deletedCount).toBe(0);
    });
  });
});
