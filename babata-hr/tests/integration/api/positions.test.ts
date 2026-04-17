// Positions API Integration Tests - BabataHR
// Full request-response cycle tests for Position endpoints

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { positionsRouter } from '../../../src/api/routes/positions.js';
import { createMockPrisma, createMockPosition, createMockNode, MockPrisma } from '../helpers.js';

// ============================================================================
// Tests
// ============================================================================

describe('Positions API', () => {
  let app: FastifyInstance;
  let mockPrisma: MockPrisma;
  let authHeader: { authorization: string };

  beforeEach(async () => {
    mockPrisma = createMockPrisma();

    const Fastify = (await import('fastify')).default;
    const { errorHandler } = await import('../../../src/api/middleware/error.js');

    app = Fastify({ logger: false });

    app.decorate('ctx', { prisma: mockPrisma } as any);
    app.setErrorHandler(errorHandler);

    // Register JWT plugin
    await app.register(fastifyJwt, {
      secret: 'test-secret'
    });

    // Generate auth token for protected routes
    const token = app.jwt.sign({ id: 'user-1', email: 'test@example.com', name: 'Test User', role: 'admin' });
    authHeader = { authorization: `Bearer ${token}` };

    await app.register(positionsRouter, { prefix: '/api/positions' });
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  // ==========================================================================
  // GET /api/positions - List Positions
  // ==========================================================================

  describe('GET /api/positions', () => {
    it('should return paginated list of positions', async () => {
      const positions = [createMockPosition(), createMockPosition({ id: '660e8400-e29b-41d4-a716-446655440001', status: 'OCCUPIED' })];

      mockPrisma.position.findMany.mockResolvedValue(positions as any);
      mockPrisma.position.count.mockResolvedValue(2);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.meta.total).toBe(2);
    });

    it('should filter positions by nodeId', async () => {
      const nodeId = '770e8400-e29b-41d4-a716-446655440000';
      const position = createMockPosition({ nodeId });

      mockPrisma.position.findMany.mockResolvedValue([position] as any);
      mockPrisma.position.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: `/api/positions?nodeId=${nodeId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: { nodeId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should filter positions by status', async () => {
      const occupiedPosition = createMockPosition({ status: 'OCCUPIED' });

      mockPrisma.position.findMany.mockResolvedValue([occupiedPosition] as any);
      mockPrisma.position.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions?status=OCCUPIED'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data[0].status).toBe('OCCUPIED');
    });

    it('should support pagination parameters', async () => {
      mockPrisma.position.findMany.mockResolvedValue([]);
      mockPrisma.position.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions?page=2&limit=10'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.position.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 10,
        take: 10,
        orderBy: { createdAt: 'desc' }
      });
    });

    it('should return empty array when no positions exist', async () => {
      mockPrisma.position.findMany.mockResolvedValue([]);
      mockPrisma.position.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(0);
    });
  });

  // ==========================================================================
  // GET /api/positions/:positionId - Get Position by ID
  // ==========================================================================

  describe('GET /api/positions/:positionId', () => {
    it('should return position with details', async () => {
      const position = createMockPosition();
      const positionWithDetails = {
        ...position,
        node: { id: position.nodeId, name: 'Engineering' },
        reportsTo: null,
        compPackage: null,
        proxy: null
      };

      mockPrisma.position.findUnique.mockResolvedValue(positionWithDetails as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/positions/${position.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(position.id);
      expect(body.data.title).toBe('Software Engineer');
      expect(body.data.node.name).toBe('Engineering');
    });

    it('should return 404 when position not found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/660e8400-e29b-41d4-a716-446655440099'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('POSITION_NOT_FOUND');
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // GET /api/positions/:positionId/chain - Get Reports Chain
  // ==========================================================================

  describe('GET /api/positions/:positionId/chain', () => {
    it('should return reports chain', async () => {
      // Mock the recursive query for reports chain
      // First call: initial position check
      // Second call: first iteration (initial position with node)
      // Third call: second iteration (parent position with node)
      mockPrisma.position.findUnique
        .mockResolvedValueOnce({
          id: '660e8400-e29b-41d4-a716-446655440000',
          title: 'Software Engineer',
          status: 'VACANT',
          reportsToId: '660e8400-e29b-41d4-a716-446655440001',
          node: { id: 'node-1', name: 'Engineering' }
        } as any)
        .mockResolvedValueOnce({
          id: '660e8400-e29b-41d4-a716-446655440000',
          title: 'Software Engineer',
          status: 'VACANT',
          reportsToId: '660e8400-e29b-41d4-a716-446655440001',
          node: { id: 'node-1', name: 'Engineering' }
        } as any)
        .mockResolvedValueOnce({
          id: '660e8400-e29b-41d4-a716-446655440001',
          title: 'Engineering Manager',
          status: 'OCCUPIED',
          reportsToId: null,
          node: { id: 'node-1', name: 'Engineering' }
        } as any);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/660e8400-e29b-41d4-a716-446655440000/chain'
      });

      expect(response.statusCode).toBe(200);
    });

    it('should return 404 when position not found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/660e8400-e29b-41d4-a716-446655440099/chain'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/positions - Create Position
  // ==========================================================================

  describe('POST /api/positions', () => {
    it('should create a new position', async () => {
      const node = createMockNode();
      const newPosition = createMockPosition();

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.position.create.mockResolvedValue(newPosition as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        headers: authHeader,
        payload: {
          title: 'Software Engineer',
          nodeId: node.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.title).toBe('Software Engineer');
      expect(body.data.nodeId).toBe(node.id);
    });

    it('should create position with reportsToId', async () => {
      const node = createMockNode();
      const reportsTo = createMockPosition();
      const newPosition = createMockPosition({ reportsToId: reportsTo.id });

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.position.findUnique.mockResolvedValue(reportsTo as any);
      mockPrisma.position.create.mockResolvedValue(newPosition as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        headers: authHeader,
        payload: {
          title: 'Team Lead',
          nodeId: node.id,
          reportsToId: reportsTo.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.reportsToId).toBe(reportsTo.id);
    });

    it('should create position with provided status', async () => {
      const node = createMockNode();
      const newPosition = createMockPosition({ status: 'OCCUPIED' });

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.position.create.mockResolvedValue(newPosition as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        headers: authHeader,
        payload: {
          title: 'Occupied Position',
          nodeId: node.id,
          status: 'OCCUPIED'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('OCCUPIED');
    });

    it('should return 400 when title is missing', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        payload: {
          nodeId: '770e8400-e29b-41d4-a716-446655440000'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 when nodeId is missing', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        payload: {
          title: 'Software Engineer'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for invalid UUID format on nodeId', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/positions',
        payload: {
          title: 'Software Engineer',
          nodeId: 'invalid-uuid'
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // PATCH /api/positions/:positionId - Update Position
  // ==========================================================================

  describe('PATCH /api/positions/:positionId', () => {
    it('should update position title', async () => {
      const position = createMockPosition();
      const updatedPosition = { ...position, title: 'Senior Software Engineer' };

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.position.update.mockResolvedValue(updatedPosition as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${position.id}`,
        headers: authHeader,
        payload: {
          title: 'Senior Software Engineer'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.title).toBe('Senior Software Engineer');
    });

    it('should update position reportsToId', async () => {
      const position = createMockPosition();
      const reportsTo = createMockPosition({ id: '660e8400-e29b-41d4-a716-446655440001' });
      const updatedPosition = { ...position, reportsToId: reportsTo.id };

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.position.findUnique.mockResolvedValue(reportsTo as any);
      mockPrisma.position.update.mockResolvedValue(updatedPosition as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${position.id}`,
        headers: authHeader,
        payload: {
          reportsToId: reportsTo.id
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.reportsToId).toBe(reportsTo.id);
    });

    it('should update position status', async () => {
      const position = createMockPosition();
      const updatedPosition = { ...position, status: 'ARCHIVED' };

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.position.update.mockResolvedValue(updatedPosition as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${position.id}`,
        headers: authHeader,
        payload: {
          status: 'ARCHIVED'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('ARCHIVED');
    });

    it('should set reportsToId to null', async () => {
      const position = createMockPosition({ reportsToId: '660e8400-e29b-41d4-a716-446655440001' });
      const updatedPosition = { ...position, reportsToId: null };

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.position.update.mockResolvedValue(updatedPosition as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${position.id}`,
        headers: authHeader,
        payload: {
          reportsToId: null
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.reportsToId).toBeNull();
    });

    it('should return 404 when position not found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/positions/660e8400-e29b-41d4-a716-446655440099',
        headers: authHeader,
        payload: {
          title: 'New Title'
        }
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/positions/:positionId/comp-package/:compPackageId - Link Comp Package
  // ==========================================================================

  describe('POST /api/positions/:positionId/comp-package/:compPackageId', () => {
    it('should link comp package to position', async () => {
      const position = createMockPosition();
      const compPackageId = '990e8400-e29b-41d4-a716-446655440000';
      const updatedPosition = { ...position, compPackageId };

      mockPrisma.position.findUnique.mockResolvedValue(position as any);
      mockPrisma.compPackage.findUnique.mockResolvedValue({
        id: compPackageId,
        name: 'Senior Package',
        basePay: 150000,
        bonusRatio: 0.2,
        allowance: 15000,
        gradeBand: 'B3',
        annualCost: 195000
      } as any);
      mockPrisma.position.update.mockResolvedValue(updatedPosition as any);

      const response = await app.inject({
        method: 'POST',
        url: `/api/positions/${position.id}/comp-package/${compPackageId}`,
        headers: authHeader
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.compPackageId).toBe(compPackageId);
    });

    it('should return 404 when position not found', async () => {
      mockPrisma.position.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions/660e8400-e29b-41d4-a716-446655440099/comp-package/990e8400-e29b-41d4-a716-446655440000',
        headers: authHeader
      });

      expect(response.statusCode).toBe(404);
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/positions/invalid-uuid/comp-package/also-invalid',
        headers: authHeader
      });

      expect(response.statusCode).toBe(400);
    });
  });
});
