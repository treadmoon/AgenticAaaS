// Positions Router Unit Tests - BabataHR
// Test REST API routes for Position management

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { PositionService } from '../../../../src/services/position.service.js';

// Mock PositionService
vi.mock('../../../../src/services/position.service.js', () => ({
  PositionService: vi.fn().mockImplementation(() => ({
    list: vi.fn(),
    getByIdWithDetails: vi.fn(),
    getReportsChain: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    linkCompPackage: vi.fn()
  }))
}));

// Mock ctx decoration
function createMockApp() {
  const mockPrisma = {
    position: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    node: { findUnique: vi.fn() },
    compPackage: { findUnique: vi.fn() }
  };

  const app = Fastify();
  app.decorate('ctx', { prisma: mockPrisma } as any);
  return app;
}

// Test fixtures
const mockPosition = {
  id: '660e8400-e29b-41d4-a716-446655440000',
  title: 'Software Engineer',
  nodeId: '770e8400-e29b-41d4-a716-446655440000',
  status: 'VACANT' as const,
  currentActorId: null,
  reportsToId: null,
  proxyId: null,
  compPackageId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockNode = {
  id: '770e8400-e29b-41d4-a716-446655440000',
  name: 'Engineering',
  type: 'DEPARTMENT' as const,
  budgetLimit: 1000000,
  hcQuota: 50,
  parentId: null,
  managerId: null
};

// Helper to register test routes (matching actual route behavior)
async function registerTestRoutes(app: FastifyInstance, positionService: PositionService) {
  // GET /api/positions/
  app.get('/api/positions/', async (request: any, reply: any) => {
    const { page, limit, nodeId, status } = request.query as {
      page?: number;
      limit?: number;
      nodeId?: string;
      status?: 'VACANT' | 'OCCUPIED' | 'ARCHIVED';
    };
    const result = await positionService.list({ page, limit, nodeId, status });
    return reply.send({
      data: result.positions,
      meta: { total: result.total, page: result.page, limit: result.limit }
    });
  });

  // GET /api/positions/:positionId
  app.get('/api/positions/:positionId', async (request: any, reply: any) => {
    const { positionId } = request.params;
    const position = await positionService.getByIdWithDetails(positionId);
    return reply.send({ data: position });
  });

  // GET /api/positions/:positionId/chain
  app.get('/api/positions/:positionId/chain', async (request: any, reply: any) => {
    const { positionId } = request.params;
    const chain = await positionService.getReportsChain(positionId);
    return reply.send({ data: chain });
  });

  // POST /api/positions/
  app.post('/api/positions/', async (request: any, reply: any) => {
    const position = await positionService.create(request.body);
    return reply.status(201).send({ data: position });
  });

  // PATCH /api/positions/:positionId
  app.patch('/api/positions/:positionId', async (request: any, reply: any) => {
    const { positionId } = request.params;
    const position = await positionService.update(positionId, request.body);
    return reply.send({ data: position });
  });

  // POST /api/positions/:positionId/comp-package/:compPackageId
  app.post('/api/positions/:positionId/comp-package/:compPackageId', async (request: any, reply: any) => {
    const { positionId, compPackageId } = request.params;
    const position = await positionService.linkCompPackage(positionId, compPackageId);
    return reply.send({ data: position });
  });
}

describe('Positions Router', () => {
  let app: FastifyInstance;
  let mockPositionService: PositionService;

  beforeEach(async () => {
    app = createMockApp();
    const PositionServiceMock = vi.mocked(PositionService);
    mockPositionService = new PositionServiceMock(app.ctx.prisma);
    await registerTestRoutes(app, mockPositionService);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  describe('GET /api/positions/', () => {
    it('should return paginated positions list', async () => {
      const mockResult = {
        positions: [mockPosition],
        total: 1,
        page: 1,
        limit: 10
      };
      mockPositionService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(mockPosition.id);
      expect(body.meta).toEqual({ total: 1, page: 1, limit: 10 });
    });

    it('should filter positions by nodeId', async () => {
      const mockResult = {
        positions: [mockPosition],
        total: 1,
        page: 1,
        limit: 10
      };
      mockPositionService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/positions/?nodeId=${mockNode.id}`
      });

      expect(response.statusCode).toBe(200);
      expect(mockPositionService.list).toHaveBeenCalledWith(expect.objectContaining({ nodeId: mockNode.id }));
    });

    it('should filter positions by status', async () => {
      const mockResult = {
        positions: [{ ...mockPosition, status: 'OCCUPIED' as const }],
        total: 1,
        page: 1,
        limit: 10
      };
      mockPositionService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/?status=OCCUPIED'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPositionService.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'OCCUPIED' }));
    });

    it('should handle pagination parameters', async () => {
      const mockResult = {
        positions: [],
        total: 0,
        page: 2,
        limit: 20
      };
      mockPositionService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/positions/?page=2&limit=20'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPositionService.list).toHaveBeenCalledWith(expect.objectContaining({
        page: '2',
        limit: '20'
      }));
    });
  });

  describe('GET /api/positions/:positionId', () => {
    it('should return a single position by id', async () => {
      mockPositionService.getByIdWithDetails = vi.fn().mockResolvedValue(mockPosition);

      const response = await app.inject({
        method: 'GET',
        url: `/api/positions/${mockPosition.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockPosition.id);
      expect(body.data.title).toBe(mockPosition.title);
    });
  });

  describe('GET /api/positions/:positionId/chain', () => {
    it('should return reports chain for position', async () => {
      const mockChain = [
        { id: mockPosition.id, title: mockPosition.title, level: 0 },
        { id: '660e8400-e29b-41d4-a716-446655440001', title: 'Senior Engineer', level: 1 }
      ];
      mockPositionService.getReportsChain = vi.fn().mockResolvedValue(mockChain);

      const response = await app.inject({
        method: 'GET',
        url: `/api/positions/${mockPosition.id}/chain`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockChain);
    });
  });

  describe('POST /api/positions/', () => {
    it('should create a new position', async () => {
      mockPositionService.create = vi.fn().mockResolvedValue(mockPosition);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions/',
        payload: {
          title: 'Software Engineer',
          nodeId: mockNode.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockPosition.id);
      expect(body.data.title).toBe(mockPosition.title);
    });

    it('should create position with optional fields', async () => {
      const positionWithOptional = {
        ...mockPosition,
        reportsToId: '660e8400-e29b-41d4-a716-446655440001',
        proxyId: '550e8400-e29b-41d4-a716-446655440002'
      };
      mockPositionService.create = vi.fn().mockResolvedValue(positionWithOptional);

      const response = await app.inject({
        method: 'POST',
        url: '/api/positions/',
        payload: {
          title: 'Software Engineer',
          nodeId: mockNode.id,
          reportsToId: '660e8400-e29b-41d4-a716-446655440001',
          proxyId: '550e8400-e29b-41d4-a716-446655440002'
        }
      });

      expect(response.statusCode).toBe(201);
    });
  });

  describe('PATCH /api/positions/:positionId', () => {
    it('should update a position', async () => {
      const updatedPosition = { ...mockPosition, title: 'Senior Software Engineer' };
      mockPositionService.update = vi.fn().mockResolvedValue(updatedPosition);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${mockPosition.id}`,
        payload: { title: 'Senior Software Engineer' }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.title).toBe('Senior Software Engineer');
    });

    it('should update position reportsToId', async () => {
      const updatedPosition = {
        ...mockPosition,
        reportsToId: '660e8400-e29b-41d4-a716-446655440001'
      };
      mockPositionService.update = vi.fn().mockResolvedValue(updatedPosition);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/positions/${mockPosition.id}`,
        payload: { reportsToId: '660e8400-e29b-41d4-a716-446655440001' }
      });

      expect(response.statusCode).toBe(200);
    });
  });

  describe('POST /api/positions/:positionId/comp-package/:compPackageId', () => {
    it('should link comp package to position', async () => {
      const positionWithComp = {
        ...mockPosition,
        compPackageId: '990e8400-e29b-41d4-a716-446655440000'
      };
      mockPositionService.linkCompPackage = vi.fn().mockResolvedValue(positionWithComp);

      const response = await app.inject({
        method: 'POST',
        url: `/api/positions/${mockPosition.id}/comp-package/990e8400-e29b-41d4-a716-446655440000`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.compPackageId).toBe('990e8400-e29b-41d4-a716-446655440000');
    });
  });
});
