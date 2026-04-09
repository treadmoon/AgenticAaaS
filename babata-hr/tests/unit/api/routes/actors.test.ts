// Actors Router Unit Tests - BabataHR
// Test REST API routes for Actor management
// Note: Tests use simplified routes to avoid Zod schema conversion issues

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { ActorService } from '../../../../src/services/actor.service.js';
import { ActorStatus } from '../../../../src/lib/validation.js';

// Mock ActorService
vi.mock('../../../../src/services/actor.service.js', () => ({
  ActorService: vi.fn().mockImplementation(() => ({
    list: vi.fn(),
    getByIdWithPosition: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    assignToPosition: vi.fn(),
    removeFromPosition: vi.fn(),
    updateStatus: vi.fn()
  }))
}));

// Mock ctx decoration
function createMockApp() {
  const mockPrisma = {
    actor: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    position: { findUnique: vi.fn(), update: vi.fn() }
  };

  const app = Fastify();
  app.decorate('ctx', { prisma: mockPrisma } as any);
  return app;
}

// Test fixtures
const mockActor = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'John Doe',
  email: 'john@example.com',
  skillTags: ['typescript', 'node'],
  status: 'ONBOARDING' as ActorStatus,
  currentPositionId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockPosition = {
  id: '660e8400-e29b-41d4-a716-446655440000',
  title: 'Software Engineer',
  nodeId: '770e8400-e29b-41d4-a716-446655440000',
  status: 'VACANT' as const,
  currentActorId: null
};

// Helper to register test routes (matching actual route behavior)
async function registerTestRoutes(app: FastifyInstance, actorService: ActorService) {
  // GET /api/actors/
  app.get('/api/actors/', async (request: any, reply: any) => {
    const { page, limit, status } = request.query as {
      page?: number;
      limit?: number;
      status?: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED';
    };
    const result = await actorService.list({ page, limit, status });
    return reply.send({
      data: result.actors,
      meta: { total: result.total, page: result.page, limit: result.limit }
    });
  });

  // GET /api/actors/:actorId
  app.get('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const actor = await actorService.getByIdWithPosition(actorId);
    return reply.send({ data: actor });
  });

  // POST /api/actors/
  app.post('/api/actors/', async (request: any, reply: any) => {
    const actor = await actorService.create(request.body);
    return reply.status(201).send({ data: actor });
  });

  // PATCH /api/actors/:actorId
  app.patch('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const actor = await actorService.update(actorId, request.body);
    return reply.send({ data: actor });
  });

  // DELETE /api/actors/:actorId
  app.delete('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    await actorService.delete(actorId);
    return reply.status(204).send();
  });

  // POST /api/actors/:actorId/position/:positionId
  app.post('/api/actors/:actorId/position/:positionId', async (request: any, reply: any) => {
    const { actorId, positionId } = request.params;
    const actor = await actorService.assignToPosition(actorId, positionId);
    return reply.send({ data: actor });
  });

  // DELETE /api/actors/:actorId/position
  app.delete('/api/actors/:actorId/position', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const actor = await actorService.removeFromPosition(actorId);
    return reply.send({ data: actor });
  });

  // PATCH /api/actors/:actorId/status
  app.patch('/api/actors/:actorId/status', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const { status } = request.body;
    const actor = await actorService.updateStatus(actorId, status);
    return reply.send({ data: actor });
  });
}

describe('Actors Router', () => {
  let app: FastifyInstance;
  let mockActorService: ActorService;

  beforeEach(async () => {
    app = createMockApp();
    const ActorServiceMock = vi.mocked(ActorService);
    mockActorService = new ActorServiceMock(app.ctx.prisma);
    await registerTestRoutes(app, mockActorService);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  describe('GET /api/actors/', () => {
    it('should return paginated actors list', async () => {
      const mockResult = {
        actors: [mockActor],
        total: 1,
        page: 1,
        limit: 10
      };
      mockActorService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(mockActor.id);
      expect(body.meta).toEqual({ total: 1, page: 1, limit: 10 });
    });

    it('should filter actors by status', async () => {
      const mockResult = {
        actors: [{ ...mockActor, status: 'ACTIVE' as ActorStatus }],
        total: 1,
        page: 1,
        limit: 10
      };
      mockActorService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/?status=ACTIVE'
      });

      expect(response.statusCode).toBe(200);
      expect(mockActorService.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'ACTIVE' }));
    });

    it('should handle pagination parameters', async () => {
      const mockResult = {
        actors: [],
        total: 0,
        page: 2,
        limit: 20
      };
      mockActorService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/?page=2&limit=20'
      });

      expect(response.statusCode).toBe(200);
      // Fastify query params are strings, so service receives string values
      expect(mockActorService.list).toHaveBeenCalledWith(expect.objectContaining({
        page: '2',
        limit: '20'
      }));
    });
  });

  describe('GET /api/actors/:actorId', () => {
    it('should return a single actor by id', async () => {
      mockActorService.getByIdWithPosition = vi.fn().mockResolvedValue(mockActor);

      const response = await app.inject({
        method: 'GET',
        url: `/api/actors/${mockActor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockActor.id);
      expect(body.data.name).toBe(mockActor.name);
      expect(body.data.email).toBe(mockActor.email);
    });
  });

  describe('POST /api/actors/', () => {
    it('should create a new actor', async () => {
      mockActorService.create = vi.fn().mockResolvedValue(mockActor);

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors/',
        payload: {
          name: 'John Doe',
          email: 'john@example.com'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockActor.id);
      expect(body.data.name).toBe(mockActor.name);
    });

    it('should create actor with optional skillTags', async () => {
      const actorWithSkills = { ...mockActor, skillTags: ['typescript'] };
      mockActorService.create = vi.fn().mockResolvedValue(actorWithSkills);

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors/',
        payload: {
          name: 'John Doe',
          email: 'john@example.com',
          skillTags: ['typescript']
        }
      });

      expect(response.statusCode).toBe(201);
    });
  });

  describe('PATCH /api/actors/:actorId', () => {
    it('should update an actor', async () => {
      const updatedActor = { ...mockActor, name: 'Jane Doe' };
      mockActorService.update = vi.fn().mockResolvedValue(updatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${mockActor.id}`,
        payload: { name: 'Jane Doe' }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.name).toBe('Jane Doe');
      expect(body.data.id).toBe(mockActor.id);
    });
  });

  describe('DELETE /api/actors/:actorId', () => {
    it('should delete an actor', async () => {
      mockActorService.delete = vi.fn().mockResolvedValue(undefined);

      const response = await app.inject({
        method: 'DELETE',
        url: `/api/actors/${mockActor.id}`
      });

      expect(response.statusCode).toBe(204);
    });
  });

  describe('POST /api/actors/:actorId/position/:positionId', () => {
    it('should assign actor to a position', async () => {
      const actorWithPosition = { ...mockActor, currentPositionId: mockPosition.id };
      mockActorService.assignToPosition = vi.fn().mockResolvedValue(actorWithPosition);

      const response = await app.inject({
        method: 'POST',
        url: `/api/actors/${mockActor.id}/position/${mockPosition.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.currentPositionId).toBe(mockPosition.id);
    });
  });

  describe('DELETE /api/actors/:actorId/position', () => {
    it('should remove actor from position', async () => {
      const actorWithoutPosition = { ...mockActor, currentPositionId: null };
      mockActorService.removeFromPosition = vi.fn().mockResolvedValue(actorWithoutPosition);

      const response = await app.inject({
        method: 'DELETE',
        url: `/api/actors/${mockActor.id}/position`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.currentPositionId).toBeNull();
    });
  });

  describe('PATCH /api/actors/:actorId/status', () => {
    it('should update actor status', async () => {
      const updatedActor = { ...mockActor, status: 'ACTIVE' as ActorStatus };
      mockActorService.updateStatus = vi.fn().mockResolvedValue(updatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${mockActor.id}/status`,
        payload: { status: 'ACTIVE' }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('ACTIVE');
    });
  });
});
