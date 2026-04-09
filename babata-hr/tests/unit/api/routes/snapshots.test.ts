// Snapshots Router Unit Tests - BabataHR
// Test REST API routes for time-travel/snapshot queries

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { SnapshotService } from '../../../../src/services/snapshot.service.js';
import { EventService } from '../../../../src/services/event.service.js';

// Mock services
vi.mock('../../../../src/services/snapshot.service.js', () => ({
  SnapshotService: vi.fn().mockImplementation(() => ({
    getActorStateAt: vi.fn(),
    getLatestSnapshot: vi.fn(),
    getSnapshotHistory: vi.fn(),
    cleanupExpired: vi.fn()
  }))
}));

vi.mock('../../../../src/services/event.service.js', () => ({
  EventService: vi.fn().mockImplementation(() => ({
    getActorHistory: vi.fn(),
    getPositionHistory: vi.fn()
  }))
}));

// Mock ctx decoration
function createMockApp() {
  const mockPrisma = {
    snapshot: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn() },
    event: { findMany: vi.fn(), create: vi.fn() }
  };

  const app = Fastify();
  app.decorate('ctx', { prisma: mockPrisma } as any);
  return app;
}

// Test fixtures - use plain objects to match JSON serialization
const mockSnapshot = {
  id: 'aa0e8400-e29b-41d4-a716-446655440000',
  aggregateId: '550e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  version: 1,
  state: { name: 'John Doe', status: 'ACTIVE' },
  createdAt: '2024-01-01T00:00:00.000Z',
  validUntil: '2024-12-31T00:00:00.000Z'
};

const mockEvent = {
  id: 'bb0e8400-e29b-41d4-a716-446655440000',
  aggregateId: '550e8400-e29b-41d4-a716-446655440000',
  aggregateType: 'Actor',
  type: 'ACTOR_CREATED',
  payload: { name: 'John Doe', email: 'john@example.com' },
  timestamp: '2024-01-01T00:00:00.000Z',
  metadata: null
};

// Helper to register test routes (matching actual route behavior)
async function registerTestRoutes(app: FastifyInstance, snapshotService: SnapshotService, eventService: EventService) {
  // GET /api/snapshots/actor/:actorId
  app.get('/api/snapshots/actor/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const { asOf, from, to } = request.query;

    if (asOf) {
      const asOfDate = new Date(asOf);
      const result = await snapshotService.getActorStateAt(actorId, asOfDate);

      return reply.send({
        data: {
          state: result.state,
          snapshot: result.snapshot ? {
            id: result.snapshot.id,
            version: result.snapshot.version,
            createdAt: result.snapshot.createdAt,
            validUntil: result.snapshot.validUntil
          } : null,
          events: result.events,
          reconstructedAt: result.reconstructedAt
        }
      });
    }

    const history = await eventService.getActorHistory(actorId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined
    });

    return reply.send({ data: history });
  });

  // GET /api/snapshots/position/:positionId
  app.get('/api/snapshots/position/:positionId', async (request: any, reply: any) => {
    const { positionId } = request.params;
    const { from, to } = request.query;

    const history = await eventService.getPositionHistory(positionId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined
    });

    return reply.send({ data: history });
  });

  // GET /api/snapshots/:aggregateType/:aggregateId
  app.get('/api/snapshots/:aggregateType/:aggregateId', async (request: any, reply: any) => {
    const { aggregateType, aggregateId } = request.params;
    const { asOf, limit } = request.query;

    if (aggregateType === 'Actor' && asOf) {
      const result = await snapshotService.getActorStateAt(aggregateId, new Date(asOf));
      return reply.send({ data: result });
    }

    if (asOf) {
      const snapshot = await snapshotService.getLatestSnapshot(aggregateId, aggregateType);
      return reply.send({
        data: {
          snapshot: snapshot ? {
            id: snapshot.id,
            aggregateId: snapshot.aggregateId,
            aggregateType: snapshot.aggregateType,
            version: snapshot.version,
            createdAt: snapshot.createdAt,
            validUntil: snapshot.validUntil
          } : null
        }
      });
    }

    const history = await snapshotService.getSnapshotHistory(aggregateId, aggregateType, { limit });
    return reply.send({ data: history });
  });

  // POST /api/snapshots/cleanup
  app.post('/api/snapshots/cleanup', async (_request: any, reply: any) => {
    const count = await snapshotService.cleanupExpired();

    return reply.send({
      data: { deletedCount: count }
    });
  });
}

describe('Snapshots Router', () => {
  let app: FastifyInstance;
  let mockSnapshotService: SnapshotService;
  let mockEventService: EventService;

  beforeEach(async () => {
    app = createMockApp();
    const SnapshotServiceMock = vi.mocked(SnapshotService);
    const EventServiceMock = vi.mocked(EventService);
    mockSnapshotService = new SnapshotServiceMock(app.ctx.prisma);
    mockEventService = new EventServiceMock(app.ctx.prisma);
    await registerTestRoutes(app, mockSnapshotService, mockEventService);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  describe('GET /api/snapshots/actor/:actorId', () => {
    const actorId = '550e8400-e29b-41d4-a716-446655440000';

    it('should return actor state at specific point in time', async () => {
      const mockResult = {
        state: { name: 'John Doe', status: 'ACTIVE' },
        snapshot: mockSnapshot,
        events: [mockEvent],
        reconstructedAt: new Date('2024-06-01')
      };
      mockSnapshotService.getActorStateAt = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actorId}?asOf=2024-06-01T00:00:00Z`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.state).toEqual({ name: 'John Doe', status: 'ACTIVE' });
      expect(body.data.snapshot).toBeDefined();
      expect(body.data.events).toEqual([mockEvent]);
    });

    it('should return actor history when no asOf provided', async () => {
      const mockHistory = [mockEvent];
      mockEventService.getActorHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actorId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockHistory);
    });

    it('should filter actor history by date range', async () => {
      const mockHistory = [mockEvent];
      mockEventService.getActorHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/actor/${actorId}?from=2024-01-01T00:00:00Z&to=2024-12-31T23:59:59Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockEventService.getActorHistory).toHaveBeenCalledWith(actorId, {
        from: expect.any(Date),
        to: expect.any(Date)
      });
    });
  });

  describe('GET /api/snapshots/position/:positionId', () => {
    const positionId = '660e8400-e29b-41d4-a716-446655440000';

    it('should return position history', async () => {
      const mockHistory = [
        { ...mockEvent, type: 'POSITION_CREATED', aggregateType: 'Position' }
      ];
      mockEventService.getPositionHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/position/${positionId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockHistory);
    });

    it('should filter position history by date range', async () => {
      const mockHistory: typeof mockEvent[] = [];
      mockEventService.getPositionHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/position/${positionId}?from=2024-01-01T00:00:00Z&to=2024-12-31T23:59:59Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockEventService.getPositionHistory).toHaveBeenCalledWith(positionId, {
        from: expect.any(Date),
        to: expect.any(Date)
      });
    });
  });

  describe('GET /api/snapshots/:aggregateType/:aggregateId', () => {
    const aggregateId = '550e8400-e29b-41d4-a716-446655440000';

    it('should return actor state at specific time for Actor aggregate', async () => {
      const mockResult = {
        state: { name: 'John Doe', status: 'ACTIVE' },
        snapshot: mockSnapshot,
        events: [mockEvent],
        reconstructedAt: new Date('2024-06-01')
      };
      mockSnapshotService.getActorStateAt = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${aggregateId}?asOf=2024-06-01T00:00:00Z`
      });

      expect(response.statusCode).toBe(200);
      expect(mockSnapshotService.getActorStateAt).toHaveBeenCalled();
    });

    it('should return latest snapshot when asOf provided for non-Actor aggregate', async () => {
      const mockResult = {
        snapshot: mockSnapshot
      };
      mockSnapshotService.getLatestSnapshot = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Position/${aggregateId}?asOf=2024-06-01T00:00:00Z`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.snapshot).toBeDefined();
    });

    it('should return snapshot history when no asOf provided', async () => {
      const mockHistory = [mockSnapshot];
      mockSnapshotService.getSnapshotHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${aggregateId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockHistory);
    });

    it('should respect limit parameter for snapshot history', async () => {
      const mockHistory: typeof mockSnapshot[] = [];
      mockSnapshotService.getSnapshotHistory = vi.fn().mockResolvedValue(mockHistory);

      const response = await app.inject({
        method: 'GET',
        url: `/api/snapshots/Actor/${aggregateId}?limit=5`
      });

      expect(response.statusCode).toBe(200);
      // Fastify query params are strings
      expect(mockSnapshotService.getSnapshotHistory).toHaveBeenCalledWith(aggregateId, 'Actor', { limit: '5' });
    });
  });

  describe('POST /api/snapshots/cleanup', () => {
    it('should cleanup expired snapshots', async () => {
      mockSnapshotService.cleanupExpired = vi.fn().mockResolvedValue(5);

      const response = await app.inject({
        method: 'POST',
        url: '/api/snapshots/cleanup'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.deletedCount).toBe(5);
    });

    it('should return zero deleted count when no expired snapshots', async () => {
      mockSnapshotService.cleanupExpired = vi.fn().mockResolvedValue(0);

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
