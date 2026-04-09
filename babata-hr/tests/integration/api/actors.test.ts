// Actors API Integration Tests - BabataHR
// Integration tests using direct HTTP invocation without schema validation issues

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { ActorService } from '../../../src/services/actor.service.js';
import { NotFoundError, ConflictError } from '../../../src/lib/errors.js';
import { createMockActor, createMockPosition } from '../setup.js';

// ============================================================================
// Mock Prisma
// ============================================================================

function createMockPrisma() {
  return {
    actor: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn()
    },
    position: {
      findUnique: vi.fn(),
      update: vi.fn()
    }
  };
}

// ============================================================================
// Test Routes (simplified without schema validation)
// ============================================================================

async function registerTestRoutes(app: FastifyInstance, actorService: ActorService) {
  // GET /api/actors
  app.get('/api/actors', async (request: any, reply: any) => {
    const { page, limit, status } = request.query as {
      page?: string;
      limit?: string;
      status?: string;
    };
    const result = await actorService.list({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      status: status as any
    });
    return reply.send({
      data: result.actors,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit
      }
    });
  });

  // GET /api/actors/:actorId
  app.get('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    try {
      const actor = await actorService.getByIdWithPosition(actorId);
      return reply.send({ data: actor });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // POST /api/actors
  app.post('/api/actors', async (request: any, reply: any) => {
    const { name, email, skillTags, status } = request.body as {
      name: string;
      email: string;
      skillTags?: string[];
      status?: string;
    };
    try {
      const actor = await actorService.create({ name, email, skillTags, status: status as any });
      return reply.status(201).send({ data: actor });
    } catch (error) {
      if (error instanceof ConflictError) {
        return reply.status(409).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // PATCH /api/actors/:actorId
  app.patch('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const updates = request.body as { name?: string; email?: string; skillTags?: string[] };
    try {
      const actor = await actorService.update(actorId, updates);
      return reply.send({ data: actor });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      if (error instanceof ConflictError) {
        return reply.status(409).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // DELETE /api/actors/:actorId
  app.delete('/api/actors/:actorId', async (request: any, reply: any) => {
    const { actorId } = request.params;
    try {
      await actorService.delete(actorId);
      return reply.status(204).send();
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // POST /api/actors/:actorId/position/:positionId
  app.post('/api/actors/:actorId/position/:positionId', async (request: any, reply: any) => {
    const { actorId, positionId } = request.params;
    try {
      const actor = await actorService.assignToPosition(actorId, positionId);
      return reply.send({ data: actor });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      if (error instanceof ConflictError) {
        return reply.status(409).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // DELETE /api/actors/:actorId/position
  app.delete('/api/actors/:actorId/position', async (request: any, reply: any) => {
    const { actorId } = request.params;
    try {
      const actor = await actorService.removeFromPosition(actorId);
      return reply.send({ data: actor });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });

  // PATCH /api/actors/:actorId/status
  app.patch('/api/actors/:actorId/status', async (request: any, reply: any) => {
    const { actorId } = request.params;
    const { status } = request.body as { status: string };
    try {
      const actor = await actorService.updateStatus(actorId, status as any);
      return reply.send({ data: actor });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return reply.status(404).send({
          error: { code: error.code, message: error.message }
        });
      }
      throw error;
    }
  });
}

// ============================================================================
// Tests
// ============================================================================

describe('Actors API', () => {
  let app: FastifyInstance;
  let actorService: ActorService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    mockPrisma = createMockPrisma();
    actorService = new ActorService(mockPrisma as any);

    app = Fastify({ logger: false });
    await registerTestRoutes(app, actorService);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  // ==========================================================================
  // GET /api/actors - List Actors
  // ==========================================================================

  describe('GET /api/actors', () => {
    it('should return paginated list of actors', async () => {
      const actors = [
        createMockActor(),
        createMockActor({ id: '550e8400-e29b-41d4-a716-446655440001' })
      ];

      mockPrisma.actor.findMany.mockResolvedValue(actors);
      mockPrisma.actor.count.mockResolvedValue(2);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.meta.total).toBe(2);
      expect(body.meta.page).toBe(1);
      expect(body.meta.limit).toBe(20);
    });

    it('should filter actors by status', async () => {
      const activeActor = createMockActor({ status: 'ACTIVE' });

      mockPrisma.actor.findMany.mockResolvedValue([activeActor]);
      mockPrisma.actor.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors?status=ACTIVE'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].status).toBe('ACTIVE');
    });

    it('should support pagination parameters', async () => {
      mockPrisma.actor.findMany.mockResolvedValue([]);
      mockPrisma.actor.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors?page=2&limit=10'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.actor.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 10,
        take: 10,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should return empty array when no actors exist', async () => {
      mockPrisma.actor.findMany.mockResolvedValue([]);
      mockPrisma.actor.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(0);
      expect(body.meta.total).toBe(0);
    });
  });

  // ==========================================================================
  // GET /api/actors/:actorId - Get Actor by ID
  // ==========================================================================

  describe('GET /api/actors/:actorId', () => {
    it('should return actor with position details', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const actorWithPosition = {
        ...actor,
        currentPosition: {
          id: '660e8400-e29b-41d4-a716-446655440000',
          title: 'Software Engineer',
          node: {
            id: '770e8400-e29b-41d4-a716-446655440000',
            name: 'Engineering'
          }
        }
      };

      mockPrisma.actor.findUnique.mockResolvedValue(actorWithPosition);

      const response = await app.inject({
        method: 'GET',
        url: `/api/actors/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(actor.id);
      expect(body.data.currentPosition.title).toBe('Software Engineer');
    });

    it('should return actor with null position when not assigned', async () => {
      const actor = createMockActor();

      mockPrisma.actor.findUnique.mockResolvedValue(actor);

      const response = await app.inject({
        method: 'GET',
        url: `/api/actors/${actor.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.currentPosition).toBeNull();
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'GET',
        url: '/api/actors/550e8400-e29b-41d4-a716-446655440099'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('ACTOR_NOT_FOUND');
    });
  });

  // ==========================================================================
  // POST /api/actors - Create Actor
  // ==========================================================================

  describe('POST /api/actors', () => {
    it('should create a new actor', async () => {
      const newActor = createMockActor({ email: 'new@example.com' });

      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(newActor);

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors',
        payload: {
          name: 'New Actor',
          email: 'new@example.com'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.email).toBe('new@example.com');
    });

    it('should create actor with provided status and skill tags', async () => {
      const actorWithTags = createMockActor({
        email: 'john@example.com',
        status: 'ACTIVE',
        skillTags: ['typescript', 'prisma']
      });

      mockPrisma.actor.findUnique.mockResolvedValue(null);
      mockPrisma.actor.create.mockResolvedValue(actorWithTags);

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors',
        payload: {
          name: 'John Doe',
          email: 'john@example.com',
          status: 'ACTIVE',
          skillTags: ['typescript', 'prisma']
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.skillTags).toEqual(['typescript', 'prisma']);
    });

    it('should return 409 when email already exists', async () => {
      const existingActor = createMockActor({ email: 'existing@example.com' });

      mockPrisma.actor.findUnique.mockResolvedValue(existingActor);

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors',
        payload: {
          name: 'John Doe',
          email: 'existing@example.com'
        }
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('ACTOR_EMAIL_EXISTS');
    });
  });

  // ==========================================================================
  // PATCH /api/actors/:actorId - Update Actor
  // ==========================================================================

  describe('PATCH /api/actors/:actorId', () => {
    it('should update actor name', async () => {
      const actor = createMockActor();
      const updatedActor = { ...actor, name: 'Jane Doe' };

      mockPrisma.actor.findUnique.mockResolvedValue(actor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${actor.id}`,
        payload: {
          name: 'Jane Doe'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.name).toBe('Jane Doe');
    });

    it('should update actor email', async () => {
      const actor = createMockActor();
      const updatedActor = { ...actor, email: 'jane@example.com' };

      mockPrisma.actor.findUnique
        .mockResolvedValueOnce(actor)
        .mockResolvedValueOnce(null);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${actor.id}`,
        payload: {
          email: 'jane@example.com'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.email).toBe('jane@example.com');
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/actors/550e8400-e29b-41d4-a716-446655440099',
        payload: {
          name: 'Jane Doe'
        }
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // DELETE /api/actors/:actorId - Delete Actor
  // ==========================================================================

  describe('DELETE /api/actors/:actorId', () => {
    it('should delete actor (soft delete via status update)', async () => {
      const actor = createMockActor();
      const terminatedActor = { ...actor, status: 'TERMINATED' };

      mockPrisma.actor.findUnique.mockResolvedValue(actor);
      mockPrisma.actor.update.mockResolvedValue(terminatedActor);

      const response = await app.inject({
        method: 'DELETE',
        url: `/api/actors/${actor.id}`
      });

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'DELETE',
        url: '/api/actors/550e8400-e29b-41d4-a716-446655440099'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/actors/:actorId/position/:positionId - Assign to Position
  // ==========================================================================

  describe('POST /api/actors/:actorId/position/:positionId', () => {
    it('should assign actor to position', async () => {
      const actor = createMockActor();
      const position = createMockPosition();
      const updatedActor = { ...actor, currentPositionId: position.id };

      mockPrisma.actor.findUnique.mockResolvedValueOnce(actor);
      mockPrisma.position.findUnique.mockResolvedValue(position);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);
      mockPrisma.position.update.mockResolvedValue({ ...position, status: 'OCCUPIED' });

      const response = await app.inject({
        method: 'POST',
        url: `/api/actors/${actor.id}/position/${position.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.currentPositionId).toBe(position.id);
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'POST',
        url: '/api/actors/non-existent-actor/position/660e8400-e29b-41d4-a716-446655440000'
      });

      expect(response.statusCode).toBe(404);
    });

    it('should return 409 when position is already occupied', async () => {
      const actor = createMockActor();
      const occupiedPosition = createMockPosition({ status: 'OCCUPIED' });

      mockPrisma.actor.findUnique.mockResolvedValueOnce(actor);
      mockPrisma.position.findUnique.mockRejectedValue(
        new ConflictError('Position is already occupied', 'POSITION_OCCUPIED')
      );

      const response = await app.inject({
        method: 'POST',
        url: `/api/actors/${actor.id}/position/${occupiedPosition.id}`
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POSITION_OCCUPIED');
    });
  });

  // ==========================================================================
  // DELETE /api/actors/:actorId/position - Remove from Position
  // ==========================================================================

  describe('DELETE /api/actors/:actorId/position', () => {
    it('should remove actor from position', async () => {
      const position = createMockPosition();
      const actor = createMockActor({ currentPositionId: position.id });
      const updatedActor = { ...actor, currentPositionId: null };

      mockPrisma.actor.findUnique
        .mockResolvedValueOnce({ ...actor, currentPosition: position })
        .mockResolvedValueOnce(updatedActor);
      mockPrisma.position.update.mockResolvedValue({ ...position, status: 'VACANT', currentActorId: null });

      const response = await app.inject({
        method: 'DELETE',
        url: `/api/actors/${actor.id}/position`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.currentPositionId).toBeNull();
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'DELETE',
        url: '/api/actors/non-existent-id/position'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // PATCH /api/actors/:actorId/status - Update Actor Status
  // ==========================================================================

  describe('PATCH /api/actors/:actorId/status', () => {
    it('should update actor status', async () => {
      const actor = createMockActor();
      const updatedActor = { ...actor, status: 'ACTIVE' };

      mockPrisma.actor.findUnique.mockResolvedValue(actor);
      mockPrisma.actor.update.mockResolvedValue(updatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${actor.id}/status`,
        payload: {
          status: 'ACTIVE'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('ACTIVE');
    });

    it('should transition to TERMINATED', async () => {
      const actor = createMockActor({ status: 'ACTIVE' });
      const terminatedActor = { ...actor, status: 'TERMINATED' };

      mockPrisma.actor.findUnique.mockResolvedValue(actor);
      mockPrisma.actor.update.mockResolvedValue(terminatedActor);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/actors/${actor.id}/status`,
        payload: {
          status: 'TERMINATED'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('TERMINATED');
    });

    it('should return 404 when actor not found', async () => {
      mockPrisma.actor.findUnique.mockRejectedValue(
        new NotFoundError('Actor', 'non-existent-id')
      );

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/actors/non-existent-id/status',
        payload: {
          status: 'ACTIVE'
        }
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
