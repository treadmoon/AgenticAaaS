// Nodes API Integration Tests - BabataHR
// Full request-response cycle tests for Node endpoints

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { nodesRouter } from '../../../src/api/routes/nodes.js';
import { createMockPrisma, createMockNode, MockPrisma } from '../helpers.js';

// ============================================================================
// Tests
// ============================================================================

describe('Nodes API', () => {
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

    await app.register(nodesRouter, { prefix: '/api/nodes' });
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  // ==========================================================================
  // GET /api/nodes - List Nodes
  // ==========================================================================

  describe('GET /api/nodes', () => {
    it('should return paginated list of nodes', async () => {
      const companyNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440001', type: 'COMPANY', name: 'Acme Corp' });
      const deptNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440002', type: 'DEPARTMENT', name: 'Engineering' });
      const teamNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440003', type: 'TEAM', name: 'Backend' });

      mockPrisma.node.findMany.mockResolvedValue([companyNode, deptNode, teamNode] as any);
      mockPrisma.node.count.mockResolvedValue(3);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(3);
      expect(body.meta.total).toBe(3);
    });

    it('should filter nodes by type', async () => {
      const companyNode = createMockNode({ type: 'COMPANY', name: 'Acme Corp' });

      mockPrisma.node.findMany.mockResolvedValue([companyNode] as any);
      mockPrisma.node.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes?type=COMPANY'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].type).toBe('COMPANY');
      expect(mockPrisma.node.findMany).toHaveBeenCalledWith({
        where: { type: 'COMPANY' },
        skip: 0,
        take: 20,
        orderBy: { name: 'asc' }
      });
    });

    it('should filter nodes by parentId', async () => {
      const parentId = '770e8400-e29b-41d4-a716-446655440001';
      const childNode = createMockNode({ parentId, name: 'Child Node' });

      mockPrisma.node.findMany.mockResolvedValue([childNode] as any);
      mockPrisma.node.count.mockResolvedValue(1);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes?parentId=${parentId}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].parentId).toBe(parentId);
    });

    it('should support pagination parameters', async () => {
      mockPrisma.node.findMany.mockResolvedValue([]);
      mockPrisma.node.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes?page=2&limit=10'
      });

      expect(response.statusCode).toBe(200);
      expect(mockPrisma.node.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 10,
        take: 10,
        orderBy: { name: 'asc' }
      });
    });

    it('should return empty array when no nodes exist', async () => {
      mockPrisma.node.findMany.mockResolvedValue([]);
      mockPrisma.node.count.mockResolvedValue(0);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(0);
    });
  });

  // ==========================================================================
  // GET /api/nodes/roots - Get Root Nodes
  // ==========================================================================

  describe('GET /api/nodes/roots', () => {
    it('should return root nodes (COMPANY type)', async () => {
      const companyNode = createMockNode({ type: 'COMPANY', name: 'Acme Corp' });

      mockPrisma.node.findMany.mockResolvedValue([companyNode] as any);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/roots'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].type).toBe('COMPANY');
      expect(body.data[0].parentId).toBeNull();
    });

    it('should return empty array when no root nodes exist', async () => {
      mockPrisma.node.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/roots'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(0);
    });
  });

  // ==========================================================================
  // GET /api/nodes/:nodeId - Get Node by ID
  // ==========================================================================

  describe('GET /api/nodes/:nodeId', () => {
    it('should return node with relations', async () => {
      const parentNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440001', type: 'COMPANY', name: 'Acme Corp' });
      const node = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440000', parentId: parentNode.id });
      const nodeWithRelations = {
        ...node,
        parent: { id: parentNode.id, name: parentNode.name },
        children: [],
        manager: { id: '550e8400-e29b-41d4-a716-446655440000', name: 'John Manager' },
        _count: { positions: 5 }
      };

      mockPrisma.node.findUnique.mockResolvedValue(nodeWithRelations as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${node.id}`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.id).toBe(node.id);
      expect(body.data.name).toBe('Engineering');
      expect(body.data.parent.name).toBe('Acme Corp');
    });

    it('should return 404 when node not found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/770e8400-e29b-41d4-a716-446655440099'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NODE_NOT_FOUND');
    });

    it('should return 400 for invalid UUID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/invalid-uuid'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // GET /api/nodes/:nodeId/children - Get Node Children
  // ==========================================================================

  describe('GET /api/nodes/:nodeId/children', () => {
    it('should return child nodes', async () => {
      const parentNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440001' });
      const childNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440002', parentId: parentNode.id });

      mockPrisma.node.findUnique.mockResolvedValue(parentNode as any);
      mockPrisma.node.findMany.mockResolvedValue([childNode] as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${parentNode.id}/children`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].parentId).toBe(parentNode.id);
    });

    it('should return empty array when node has no children', async () => {
      const node = createMockNode();

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.node.findMany.mockResolvedValue([]);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${node.id}/children`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(0);
    });

    it('should return 404 when node not found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/770e8400-e29b-41d4-a716-446655440099/children'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // GET /api/nodes/:nodeId/budget - Get Budget Bucket
  // ==========================================================================

  describe('GET /api/nodes/:nodeId/budget', () => {
    it('should return budget information', async () => {
      const node = createMockNode();

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.position.findMany.mockResolvedValue([
        { id: '1', nodeId: node.id, compPackage: { annualCost: 100000 } },
        { id: '2', nodeId: node.id, compPackage: { annualCost: 150000 } }
      ] as any);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${node.id}/budget`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.totalBudget).toBe(1000000);
      expect(body.data.allocatedBudget).toBeDefined();
      expect(body.data.remainingBudget).toBeDefined();
      expect(body.data.utilizationRate).toBeDefined();
    });

    it('should return 404 when node not found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/770e8400-e29b-41d4-a716-446655440099/budget'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // GET /api/nodes/:nodeId/hc - Get Headcount Bucket
  // ==========================================================================

  describe('GET /api/nodes/:nodeId/hc', () => {
    it('should return headcount information', async () => {
      const node = createMockNode();

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.position.count.mockResolvedValue(2);

      const response = await app.inject({
        method: 'GET',
        url: `/api/nodes/${node.id}/hc`
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.totalHC).toBe(50);
      expect(body.data.allocatedHC).toBeDefined();
      expect(body.data.remainingHC).toBeDefined();
      expect(body.data.utilizationRate).toBeDefined();
    });

    it('should return 404 when node not found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/nodes/770e8400-e29b-41d4-a716-446655440099/hc'
      });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================================================
  // POST /api/nodes - Create Node
  // ==========================================================================

  describe('POST /api/nodes', () => {
    it('should create a root company node', async () => {
      const newNode = createMockNode({ type: 'COMPANY', name: 'New Company' });

      mockPrisma.node.create.mockResolvedValue(newNode as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        headers: authHeader,
        payload: {
          name: 'New Company',
          type: 'COMPANY',
          budgetLimit: 10000000,
          hcQuota: 1000
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.name).toBe('New Company');
      expect(body.data.type).toBe('COMPANY');
    });

    it('should create a child node with parentId', async () => {
      const parentNode = createMockNode({ id: '770e8400-e29b-41d4-a716-446655440001', type: 'COMPANY' });
      const newNode = createMockNode({ parentId: parentNode.id, type: 'DEPARTMENT' });

      mockPrisma.node.findUnique.mockResolvedValue(parentNode as any);
      mockPrisma.node.create.mockResolvedValue(newNode as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        headers: authHeader,
        payload: {
          name: 'New Division',
          type: 'DIVISION',
          budgetLimit: 5000000,
          hcQuota: 500,
          parentId: parentNode.id
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.parentId).toBe(parentNode.id);
    });

    it('should create node with manager', async () => {
      const managerId = '550e8400-e29b-41d4-a716-446655440000';
      const newNode = createMockNode({ managerId });

      mockPrisma.actor.findUnique.mockResolvedValue({ id: managerId, name: 'John Manager' } as any);
      mockPrisma.node.create.mockResolvedValue(newNode as any);

      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        headers: authHeader,
        payload: {
          name: 'Managed Division',
          type: 'DEPARTMENT',
          budgetLimit: 5000000,
          hcQuota: 500,
          managerId
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.managerId).toBe(managerId);
    });

    it('should return 400 when name is missing', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        payload: {
          type: 'COMPANY',
          budgetLimit: 10000000,
          hcQuota: 1000
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for invalid type', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        payload: {
          name: 'Invalid Node',
          type: 'INVALID_TYPE',
          budgetLimit: 1000000,
          hcQuota: 50
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 400 for negative budget limit', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/nodes',
        payload: {
          name: 'Invalid Node',
          type: 'DEPARTMENT',
          budgetLimit: -1000,
          hcQuota: 50
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  // ==========================================================================
  // PATCH /api/nodes/:nodeId - Update Node
  // ==========================================================================

  describe('PATCH /api/nodes/:nodeId', () => {
    it('should update node name', async () => {
      const node = createMockNode();
      const updatedNode = { ...node, name: 'Updated Engineering' };

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.node.update.mockResolvedValue(updatedNode as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${node.id}`,
        headers: authHeader,
        payload: {
          name: 'Updated Engineering'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.name).toBe('Updated Engineering');
    });

    it('should update budget limit', async () => {
      const node = createMockNode();
      const updatedNode = { ...node, budgetLimit: 1500000 };

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.node.update.mockResolvedValue(updatedNode as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${node.id}`,
        headers: authHeader,
        payload: {
          budgetLimit: 1500000
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.budgetLimit).toBe(1500000);
    });

    it('should update hc quota', async () => {
      const node = createMockNode();
      const updatedNode = { ...node, hcQuota: 75 };

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.node.update.mockResolvedValue(updatedNode as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${node.id}`,
        headers: authHeader,
        payload: {
          hcQuota: 75
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.hcQuota).toBe(75);
    });

    it('should update manager', async () => {
      const node = createMockNode();
      const managerId = '550e8400-e29b-41d4-a716-446655440099';
      const updatedNode = { ...node, managerId };

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.actor.findUnique.mockResolvedValue({ id: managerId, name: 'New Manager' } as any);
      mockPrisma.node.update.mockResolvedValue(updatedNode as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${node.id}`,
        headers: authHeader,
        payload: {
          managerId
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.managerId).toBe(managerId);
    });

    it('should set managerId to null', async () => {
      const node = createMockNode({ managerId: '550e8400-e29b-41d4-a716-446655440000' });
      const updatedNode = { ...node, managerId: null };

      mockPrisma.node.findUnique.mockResolvedValue(node as any);
      mockPrisma.node.update.mockResolvedValue(updatedNode as any);

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/nodes/${node.id}`,
        headers: authHeader,
        payload: {
          managerId: null
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.managerId).toBeNull();
    });

    it('should return 404 when node not found', async () => {
      mockPrisma.node.findUnique.mockResolvedValue(null);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/nodes/770e8400-e29b-41d4-a716-446655440099',
        headers: authHeader,
        payload: {
          name: 'New Name'
        }
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
