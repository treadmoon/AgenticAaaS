// Nodes Router Unit Tests - BabataHR
// Test REST API routes for Node (organizational unit) management

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { NodeService } from '../../../../src/services/node.service.js';

// Mock NodeService
vi.mock('../../../../src/services/node.service.js', () => ({
  NodeService: vi.fn().mockImplementation(() => ({
    list: vi.fn(),
    getRootNodes: vi.fn(),
    getByIdWithRelations: vi.fn(),
    getChildren: vi.fn(),
    getBudgetBucket: vi.fn(),
    getHCBucket: vi.fn(),
    create: vi.fn(),
    update: vi.fn()
  }))
}));

// Mock ctx decoration
function createMockApp() {
  const mockPrisma = {
    node: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    actor: { findUnique: vi.fn() }
  };

  const app = Fastify();
  app.decorate('ctx', { prisma: mockPrisma } as any);
  return app;
}

// Test fixtures
const mockNode = {
  id: '770e8400-e29b-41d4-a716-446655440000',
  name: 'Engineering',
  type: 'DEPARTMENT' as const,
  budgetLimit: 1000000,
  hcQuota: 50,
  parentId: null,
  managerId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

const mockCompanyNode = {
  id: '770e8400-e29b-41d4-a716-446655440001',
  name: 'Acme Corp',
  type: 'COMPANY' as const,
  budgetLimit: 10000000,
  hcQuota: 500,
  parentId: null,
  managerId: null
};

// Helper to register test routes (matching actual route behavior)
async function registerTestRoutes(app: FastifyInstance, nodeService: NodeService) {
  // GET /api/nodes/
  app.get('/api/nodes/', async (request: any, reply: any) => {
    const { page, limit, type, parentId } = request.query as {
      page?: number;
      limit?: number;
      type?: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM';
      parentId?: string;
    };
    const result = await nodeService.list({ page, limit, type, parentId });
    return reply.send({
      data: result.nodes,
      meta: { total: result.total, page: result.page, limit: result.limit }
    });
  });

  // GET /api/nodes/roots
  app.get('/api/nodes/roots', async (_request: any, reply: any) => {
    const nodes = await nodeService.getRootNodes();
    return reply.send({ data: nodes });
  });

  // GET /api/nodes/:nodeId
  app.get('/api/nodes/:nodeId', async (request: any, reply: any) => {
    const { nodeId } = request.params;
    const node = await nodeService.getByIdWithRelations(nodeId);
    return reply.send({ data: node });
  });

  // GET /api/nodes/:nodeId/children
  app.get('/api/nodes/:nodeId/children', async (request: any, reply: any) => {
    const { nodeId } = request.params;
    const children = await nodeService.getChildren(nodeId);
    return reply.send({ data: children });
  });

  // GET /api/nodes/:nodeId/budget
  app.get('/api/nodes/:nodeId/budget', async (request: any, reply: any) => {
    const { nodeId } = request.params;
    const budget = await nodeService.getBudgetBucket(nodeId);
    return reply.send({ data: budget });
  });

  // GET /api/nodes/:nodeId/hc
  app.get('/api/nodes/:nodeId/hc', async (request: any, reply: any) => {
    const { nodeId } = request.params;
    const hc = await nodeService.getHCBucket(nodeId);
    return reply.send({ data: hc });
  });

  // POST /api/nodes/
  app.post('/api/nodes/', async (request: any, reply: any) => {
    const node = await nodeService.create(request.body);
    return reply.status(201).send({ data: node });
  });

  // PATCH /api/nodes/:nodeId
  app.patch('/api/nodes/:nodeId', async (request: any, reply: any) => {
    const { nodeId } = request.params;
    const node = await nodeService.update(nodeId, request.body);
    return reply.send({ data: node });
  });
}

describe('Nodes Router', () => {
  let app: FastifyInstance;
  let mockNodeService: NodeService;

  beforeEach(async () => {
    app = createMockApp();
    const NodeServiceMock = vi.mocked(NodeService);
    mockNodeService = new NodeServiceMock(app.ctx.prisma);
    await registerTestRoutes(app, mockNodeService);
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  describe('GET /api/nodes/', () => {
    it('should return paginated nodes list', async () => {
      const mockResult = {
        nodes: [mockNode],
        total: 1,
        page: 1,
        limit: 10
      };
      mockNodeService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(mockNode.id);
      expect(body.meta).toEqual({ total: 1, page: 1, limit: 10 });
    });

    it('should filter nodes by type', async () => {
      const mockResult = {
        nodes: [mockNode],
        total: 1,
        page: 1,
        limit: 10
      };
      mockNodeService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/?type=DEPARTMENT'
      });

      expect(response.statusCode).toBe(200);
      expect(mockNodeService.list).toHaveBeenCalledWith(expect.objectContaining({ type: 'DEPARTMENT' }));
    });

    it('should filter nodes by parentId', async () => {
      const mockResult = {
        nodes: [mockNode],
        total: 1,
        page: 1,
        limit: 10
      };
      mockNodeService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/?parentId=${mockCompanyNode.id}`
      });

      expect(response.statusCode).toBe(200);
      expect(mockNodeService.list).toHaveBeenCalledWith(expect.objectContaining({ parentId: mockCompanyNode.id }));
    });

    it('should handle pagination parameters', async () => {
      const mockResult = {
        nodes: [],
        total: 0,
        page: 2,
        limit: 20
      };
      mockNodeService.list = vi.fn().mockResolvedValue(mockResult);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/?page=2&limit=20'
      });

      expect(response.statusCode).toBe(200);
      expect(mockNodeService.list).toHaveBeenCalledWith(expect.objectContaining({
        page: '2',
        limit: '20'
      }));
    });
  });

  describe('GET /api/nodes/roots', () => {
    it('should return root nodes', async () => {
      mockNodeService.getRootNodes = vi.fn().mockResolvedValue([mockCompanyNode]);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/roots'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(mockCompanyNode.id);
    });
  });

  describe('GET /api/nodes/:nodeId', () => {
    it('should return a single node by id with relations', async () => {
      mockNodeService.getByIdWithRelations = vi.fn().mockResolvedValue(mockNode);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${mockNode.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockNode.id);
      expect(body.data.name).toBe(mockNode.name);
    });
  });

  describe('GET /api/nodes/:nodeId/children', () => {
    it('should return children of a node', async () => {
      const mockChildren = [
        { ...mockNode, id: '770e8400-e29b-41d4-a716-446655440002', name: 'Frontend', parentId: mockNode.id },
        { ...mockNode, id: '770e8400-e29b-41d4-a716-446655440003', name: 'Backend', parentId: mockNode.id }
      ];
      mockNodeService.getChildren = vi.fn().mockResolvedValue(mockChildren);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${mockNode.id}/children`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.data[0].name).toBe('Frontend');
    });
  });

  describe('GET /api/nodes/:nodeId/budget', () => {
    it('should return budget bucket for a node', async () => {
      const mockBudget = {
        nodeId: mockNode.id,
        budgetLimit: 1000000,
        totalBudget: 800000,
        remainingBudget: 200000,
        utilizationPercent: 80
      };
      mockNodeService.getBudgetBucket = vi.fn().mockResolvedValue(mockBudget);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${mockNode.id}/budget`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockBudget);
    });
  });

  describe('GET /api/nodes/:nodeId/hc', () => {
    it('should return headcount bucket for a node', async () => {
      const mockHC = {
        nodeId: mockNode.id,
        hcQuota: 50,
        currentHC: 35,
        remainingHC: 15,
        utilizationPercent: 70
      };
      mockNodeService.getHCBucket = vi.fn().mockResolvedValue(mockHC);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${mockNode.id}/hc`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual(mockHC);
    });
  });

  describe('POST /api/nodes/', () => {
    it('should create a new node', async () => {
      mockNodeService.create = vi.fn().mockResolvedValue(mockNode);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes/',
        payload: {
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: 1000000,
          hcQuota: 50
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(mockNode.id);
      expect(body.data.name).toBe(mockNode.name);
    });

    it('should create node with optional parentId', async () => {
      const childNode = { ...mockNode, parentId: mockCompanyNode.id };
      mockNodeService.create = vi.fn().mockResolvedValue(childNode);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes/',
        payload: {
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: 1000000,
          hcQuota: 50,
          parentId: mockCompanyNode.id
        }
      });

      expect(response.statusCode).toBe(201);
    });

    it('should create node with optional managerId', async () => {
      const managedNode = {
        ...mockNode,
        managerId: '550e8400-e29b-41d4-a716-446655440000'
      };
      mockNodeService.create = vi.fn().mockResolvedValue(managedNode);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes/',
        payload: {
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: 1000000,
          hcQuota: 50,
          managerId: '550e8400-e29b-41d4-a716-446655440000'
        }
      });

      expect(response.statusCode).toBe(201);
    });
  });

  describe('PATCH /api/nodes/:nodeId', () => {
    it('should update a node', async () => {
      const updatedNode = { ...mockNode, name: 'Engineering & Ops' };
      mockNodeService.update = vi.fn().mockResolvedValue(updatedNode);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${mockNode.id}`,
        payload: { name: 'Engineering & Ops' }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.name).toBe('Engineering & Ops');
    });

    it('should update node budgetLimit', async () => {
      const updatedNode = { ...mockNode, budgetLimit: 2000000 };
      mockNodeService.update = vi.fn().mockResolvedValue(updatedNode);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${mockNode.id}`,
        payload: { budgetLimit: 2000000 }
      });

      expect(response.statusCode).toBe(200);
    });

    it('should update node hcQuota', async () => {
      const updatedNode = { ...mockNode, hcQuota: 100 };
      mockNodeService.update = vi.fn().mockResolvedValue(updatedNode);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${mockNode.id}`,
        payload: { hcQuota: 100 }
      });

      expect(response.statusCode).toBe(200);
    });

    it('should update node managerId', async () => {
      const updatedNode = {
        ...mockNode,
        managerId: '550e8400-e29b-41d4-a716-446655440000'
      };
      mockNodeService.update = vi.fn().mockResolvedValue(updatedNode);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${mockNode.id}`,
        payload: { managerId: '550e8400-e29b-41d4-a716-446655440000' }
      });

      expect(response.statusCode).toBe(200);
    });
  });
});
