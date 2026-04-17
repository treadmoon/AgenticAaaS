// Admin Router - BabataHR
// API routes for admin dashboard, employees, knowledge base, and organization management

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../middleware/auth.js';
import { ActorService } from '../../services/actor.service.js';
import { PositionService } from '../../services/position.service.js';
import { NodeService } from '../../services/node.service.js';
import { IntentService } from '../../services/intent.service.js';

// In-memory document store (would be database in production)
const documents: Array<{
  id: string;
  title: string;
  content: string;
  categoryId: string | null;
  version: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}> = [];

const categories: Array<{
  id: string;
  name: string;
  icon: string;
  createdAt: Date;
}> = [
  { id: 'cat_policies', name: 'Policies', icon: '📋', createdAt: new Date() },
  { id: 'cat_handbook', name: 'Employee Handbook', icon: '📖', createdAt: new Date() },
  { id: 'cat_it', name: 'IT Guidelines', icon: '💻', createdAt: new Date() },
];

const jobLevels: Array<{
  id: string;
  name: string;
  code: string;
  track: string;
  level: number;
  salaryMin: number | null;
  salaryMax: number | null;
}> = [];

export async function adminRouter(app: FastifyInstance): Promise<void> {
  const actorService = new ActorService(app.ctx.prisma);
  const positionService = new PositionService(app.ctx.prisma);
  const nodeService = new NodeService(app.ctx.prisma);
  const intentService = new IntentService(app.ctx.prisma);

  // Require authentication for all admin routes
  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request, reply);
      // For now, allow all authenticated users
      // In production, check (request.user as JwtPayload).role === 'admin'
    } catch (err) {
      return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
  });

  /**
   * GET /api/admin/dashboard - Dashboard statistics
   */
  app.get('/dashboard', async (_request: FastifyRequest, reply: FastifyReply) => {
    const [actors, positions, nodes, intents] = await Promise.all([
      actorService.list({ limit: 1000 }),
      positionService.list({ limit: 1000 }),
      nodeService.list({ limit: 1000 }),
      intentService.list({ limit: 1000 }),
    ]);

    return reply.send({
      data: {
        actors: {
          total: actors.total,
          active: actors.actors.filter(a => a.status === 'ACTIVE').length,
          onboarding: actors.actors.filter(a => a.status === 'ONBOARDING').length,
        },
        positions: {
          total: positions.total,
          vacant: positions.positions.filter(p => p.status === 'VACANT').length,
          occupied: positions.positions.filter(p => p.status === 'OCCUPIED').length,
        },
        nodes: { total: nodes.total },
        intents: {
          pending: intents.intents.filter(i => i.status === 'PENDING').length,
          approved: intents.intents.filter(i => i.status === 'APPROVED').length,
          rejected: intents.intents.filter(i => i.status === 'REJECTED').length,
          executed: intents.intents.filter(i => i.status === 'EXECUTED').length,
        },
      },
    });
  });

  /**
   * GET /api/admin/employees - List all employees
   */
  app.get('/employees', async (_request: FastifyRequest, reply: FastifyReply) => {
    const actors = await actorService.list({ limit: 1000 });
    const employees = actors.actors.map(actor => ({
      id: actor.id,
      name: actor.name,
      email: actor.email,
      status: actor.status,
      role: 'employee',
      createdAt: actor.createdAt,
    }));
    return reply.send({ data: employees });
  });

  /**
   * PATCH /api/admin/employees/:id - Update employee
   */
  app.patch('/employees/:id', async (request: FastifyRequest<{ Params: { id: string }; Body: { isActive?: boolean; name?: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { isActive, name } = request.body;

    const actor = await actorService.getById(id);
    if (!actor) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Employee not found' } });
    }

    const newStatus = isActive !== undefined
      ? (isActive ? 'ACTIVE' : 'INACTIVE')
      : actor.status;

    const updated = await actorService.update(id, {
      name: name ?? actor.name,
      status: newStatus,
    });

    return reply.send({ data: updated });
  });

  /**
   * GET /api/admin/documents - List knowledge base documents
   */
  app.get('/documents', async (request: FastifyRequest<{ Querystring: { categoryId?: string } }>, reply: FastifyReply) => {
    const { categoryId } = request.query;
    let filtered = documents;
    if (categoryId) {
      filtered = documents.filter(d => d.categoryId === categoryId);
    }
    return reply.send({
      data: filtered.map(d => ({
        id: d.id,
        title: d.title,
        content: d.content,
        categoryId: d.categoryId,
        version: d.version,
        status: d.status,
        updatedAt: d.updatedAt,
      })),
    });
  });

  /**
   * POST /api/admin/documents - Create or update document
   */
  app.post('/documents', async (request: FastifyRequest<{ Body: { id?: string; title: string; content: string; categoryId?: string; action?: string } }>, reply: FastifyReply) => {
    const { id, title, content, categoryId, action } = request.body;

    if (action === 'delete' && id) {
      const idx = documents.findIndex(d => d.id === id);
      if (idx !== -1) {
        documents.splice(idx, 1);
        return reply.status(204).send();
      }
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Document not found' } });
    }

    if (id) {
      // Update existing
      const idx = documents.findIndex(d => d.id === id);
      if (idx === -1) {
        return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Document not found' } });
      }
      documents[idx] = {
        ...documents[idx],
        title,
        content,
        categoryId: categoryId || null,
        version: documents[idx].version + 1,
        updatedAt: new Date(),
      };
      return reply.send({ data: documents[idx] });
    }

    // Create new
    const doc = {
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      title,
      content,
      categoryId: categoryId || null,
      version: 1,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    documents.push(doc);
    return reply.status(201).send({ data: doc });
  });

  /**
   * GET /api/admin/categories - List categories
   */
  app.get('/categories', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ data: categories });
  });

  /**
   * GET /api/admin/org - Get organization data
   */
  app.get('/org', async (_request: FastifyRequest<{ Querystring: { table?: string } }>, reply: FastifyReply) => {
    const nodes = await nodeService.list({ limit: 1000 });
    const positions = await positionService.list({ limit: 1000 });

    const departments = nodes.nodes.map(node => ({
      id: node.id,
      name: node.name,
      code: node.type,
      parentId: node.parentId,
      managerId: node.managerId,
      sortOrder: 0,
    }));

    return reply.send({
      data: {
        departments,
        positions: positions.positions.map(p => ({
          id: p.id,
          name: p.title,
          code: p.id.slice(0, 8),
          departmentId: p.nodeId,
        })),
        jobLevels,
      },
    });
  });

  /**
   * POST /api/admin/org - Create organization entity
   */
  app.post('/org', async (request: FastifyRequest<{ Body: { table: string; data: any } }>, reply: FastifyReply) => {
    const { table, data } = request.body;

    if (table === 'job_levels') {
      const level = {
        id: `jl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        name: data.name,
        code: data.code,
        track: data.track || 'professional',
        level: data.level || 1,
        salaryMin: data.salaryMin || null,
        salaryMax: data.salaryMax || null,
      };
      jobLevels.push(level);
      return reply.status(201).send({ data: level });
    }

    return reply.status(400).send({ error: { code: 'INVALID_TABLE', message: 'Invalid table name' } });
  });
}
