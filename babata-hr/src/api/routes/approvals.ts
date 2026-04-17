// Approvals Router - BabataHR
// API routes for approval workflow system

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../middleware/auth.js';

interface JwtPayload {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface Approval {
  id: string;
  type: string;
  payload: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  applicantId: string;
  applicantName: string;
  applicantDept?: string;
  currentStep: number;
  totalSteps: number;
  createdAt: Date;
  updatedAt: Date;
}

// In-memory approval store (would be database in production)
const approvals: Approval[] = [
  {
    id: 'apr_001',
    type: 'leave',
    payload: { leaveType: 'annual', startDate: '2026-04-20', endDate: '2026-04-22', days: 3, reason: 'Family trip' },
    status: 'pending',
    applicantId: 'user_001',
    applicantName: 'Zhang Wei',
    applicantDept: 'Engineering',
    currentStep: 1,
    totalSteps: 2,
    createdAt: new Date('2026-04-15'),
    updatedAt: new Date('2026-04-15'),
  },
  {
    id: 'apr_002',
    type: 'expense',
    payload: { expenseType: 'Travel', amount: 2500, description: 'Client visit transportation' },
    status: 'approved',
    applicantId: 'user_002',
    applicantName: 'Li Ming',
    applicantDept: 'Sales',
    currentStep: 2,
    totalSteps: 2,
    createdAt: new Date('2026-04-10'),
    updatedAt: new Date('2026-04-12'),
  },
  {
    id: 'apr_003',
    type: 'overtime',
    payload: { date: '2026-04-18', hours: 4, reason: 'Product launch preparation' },
    status: 'pending',
    applicantId: 'user_003',
    applicantName: 'Wang Fang',
    applicantDept: 'Engineering',
    currentStep: 1,
    totalSteps: 1,
    createdAt: new Date('2026-04-14'),
    updatedAt: new Date('2026-04-14'),
  },
];

export async function approvalsRouter(app: FastifyInstance): Promise<void> {
  /**
   * GET /api/approvals - List approvals
   */
  app.get('/', {
    schema: {
      tags: ['approvals'],
      querystring: {
        type: 'object',
        properties: {
          tab: { type: 'string', enum: ['pending', 'mine', 'done'] },
        },
      },
    },
  }, async (request: FastifyRequest<{ Querystring: { tab?: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as JwtPayload).id;
    const { tab = 'pending' } = request.query;

    let filtered = approvals;

    switch (tab) {
      case 'pending':
        // Show approvals pending the current user's action
        filtered = approvals.filter(a => a.status === 'pending');
        break;
      case 'mine':
        // Show approvals created by the current user
        filtered = approvals.filter(a => a.applicantId === userId);
        break;
      case 'done':
        // Show processed approvals
        filtered = approvals.filter(a => a.status !== 'pending');
        break;
    }

    return reply.send({ data: filtered });
  });

  /**
   * GET /api/approvals/:id - Get approval detail
   */
  app.get('/:id', {
    schema: {
      tags: ['approvals'],
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' } },
      },
    },
  }, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { id } = request.params;

    const approval = approvals.find(a => a.id === id);
    if (!approval) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Approval not found' } });
    }

    return reply.send({ data: approval });
  });

  /**
   * POST /api/approvals - Create new approval
   */
  app.post('/', {
    schema: {
      tags: ['approvals'],
      body: {
        type: 'object',
        required: ['type', 'payload'],
        properties: {
          type: { type: 'string' },
          payload: { type: 'object' },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { type: string; payload: Record<string, any> } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const user = request.user as JwtPayload;
    const { type, payload } = request.body;

    const approval: Approval = {
      id: `apr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      type,
      payload,
      status: 'pending',
      applicantId: user.id,
      applicantName: user.name,
      currentStep: 1,
      totalSteps: type === 'leave' ? 2 : 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    approvals.push(approval);
    return reply.status(201).send({ data: approval });
  });

  /**
   * POST /api/approvals/:id/approve - Approve an approval
   */
  app.post('/:id/approve', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { id } = request.params;

    const approval = approvals.find(a => a.id === id);
    if (!approval) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Approval not found' } });
    }

    if (approval.status !== 'pending') {
      return reply.status(400).send({ error: { code: 'INVALID_STATUS', message: 'Approval is not pending' } });
    }

    // Move to next step or mark as approved
    if (approval.currentStep < approval.totalSteps) {
      approval.currentStep += 1;
    } else {
      approval.status = 'approved';
    }
    approval.updatedAt = new Date();

    return reply.send({ data: approval });
  });

  /**
   * POST /api/approvals/:id/reject - Reject an approval
   */
  app.post('/:id/reject', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { id } = request.params;

    const approval = approvals.find(a => a.id === id);
    if (!approval) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Approval not found' } });
    }

    if (approval.status !== 'pending') {
      return reply.status(400).send({ error: { code: 'INVALID_STATUS', message: 'Approval is not pending' } });
    }

    approval.status = 'rejected';
    approval.updatedAt = new Date();

    return reply.send({ data: approval });
  });

  /**
   * POST /api/approvals/:id/cancel - Cancel an approval
   */
  app.post('/:id/cancel', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const { id } = request.params;

    const approval = approvals.find(a => a.id === id);
    if (!approval) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Approval not found' } });
    }

    approval.status = 'cancelled';
    approval.updatedAt = new Date();

    return reply.send({ data: approval });
  });
}
