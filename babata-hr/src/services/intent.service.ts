// Intent Service - BabataHR
// Business logic for Intent entity and workflow management

import { PrismaClient, Prisma } from '@prisma/client';
import { IntentType, IntentStatus, CreateIntentInput as ValidationCreateIntentInput } from '../lib/validation.js';
import { NotFoundError, ConflictError, ValidationError, IntentNotPendingError } from '../lib/errors.js';
import { EventStore } from '../lib/event-store.js';
import { SnapshotStore } from '../lib/snapshot.js';

export interface CreateIntentInput {
  type: IntentType;
  actorId: string;
  positionId?: string | null;
  compPackageId?: string | null;
  reason?: string;
  exitType?: 'voluntary' | 'involuntary' | 'retirement';
  proxyId?: string | null;
  createdById: string;
}

export interface Intent {
  id: string;
  type: IntentType;
  status: IntentStatus;
  reason: string | null;
  actorId: string;
  positionId: string | null;
  compPackageId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntentWithDetails extends Intent {
  actor?: {
    id: string;
    name: string;
    email: string;
  };
  position?: {
    id: string;
    title: string;
    nodeName: string;
  } | null;
  createdBy?: {
    id: string;
    name: string;
  };
  evaluations?: PolicyEvaluationResult[];
}

export interface PolicyEvaluationResult {
  policy: string;
  passed: boolean;
  blocked: boolean;
  reason?: string;
}

const INTENT_STATUS_TRANSITIONS: Record<IntentStatus, IntentStatus[]> = {
  PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['EXECUTED', 'CANCELLED'],
  REJECTED: [],
  EXECUTED: [],
  CANCELLED: []
};

export class IntentService {
  private eventStore: EventStore;
  private snapshotStore: SnapshotStore;

  constructor(private prisma: PrismaClient) {
    this.eventStore = new EventStore(prisma);
    this.snapshotStore = new SnapshotStore(prisma);
  }

  /**
   * Create a new intent
   */
  async create(input: CreateIntentInput): Promise<Intent> {
    const [actor, createdBy] = await Promise.all([
      this.prisma.actor.findUnique({ where: { id: input.actorId } }),
      this.prisma.actor.findUnique({ where: { id: input.createdById } })
    ]);

    if (!actor) {
      throw new NotFoundError('Actor', input.actorId);
    }

    if (!createdBy) {
      throw new NotFoundError('Actor', input.createdById);
    }

    if (input.positionId) {
      const position = await this.prisma.position.findUnique({
        where: { id: input.positionId }
      });
      if (!position) {
        throw new NotFoundError('Position', input.positionId);
      }
    }

    if (input.compPackageId) {
      const compPackage = await this.prisma.compPackage.findUnique({
        where: { id: input.compPackageId }
      });
      if (!compPackage) {
        throw new NotFoundError('CompPackage', input.compPackageId);
      }
    }

    const intent = await this.prisma.intent.create({
      data: {
        type: input.type,
        actorId: input.actorId,
        positionId: input.positionId ?? null,
        compPackageId: input.compPackageId ?? null,
        reason: input.reason ?? null,
        exitType: input.exitType,
        proxyId: input.proxyId ?? null,
        createdById: input.createdById,
        status: 'PENDING'
      }
    });

    return this.mapToIntent(intent);
  }

  /**
   * Get intent by ID
   */
  async getById(id: string): Promise<Intent> {
    const intent = await this.prisma.intent.findUnique({
      where: { id }
    });

    if (!intent) {
      throw new NotFoundError('Intent', id);
    }

    return this.mapToIntent(intent);
  }

  /**
   * Get intent by ID with full details
   */
  async getByIdWithDetails(id: string): Promise<IntentWithDetails> {
    const intent = await this.prisma.intent.findUnique({
      where: { id },
      include: {
        actor: {
          select: { id: true, name: true, email: true }
        },
        position: {
          include: {
            node: {
              select: { id: true, name: true }
            }
          }
        },
        createdBy: {
          select: { id: true, name: true }
        },
        evaluations: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!intent) {
      throw new NotFoundError('Intent', id);
    }

    return {
      ...this.mapToIntent(intent),
      actor: intent.actor,
      position: intent.position
        ? {
            id: intent.position.id,
            title: intent.position.title,
            nodeName: intent.position.node.name
          }
        : null,
      createdBy: intent.createdBy,
      evaluations: intent.evaluations.map(e => ({
        policy: e.policy,
        passed: e.passed,
        blocked: e.blocked,
        reason: e.reason ?? undefined
      }))
    };
  }

  /**
   * List intents with filters
   */
  async list(options?: {
    page?: number;
    limit?: number;
    actorId?: string;
    status?: IntentStatus;
    type?: IntentType;
  }): Promise<{
    intents: Intent[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.IntentWhereInput = {};
    if (options?.actorId) {
      where.actorId = options.actorId;
    }
    if (options?.status) {
      where.status = options.status;
    }
    if (options?.type) {
      where.type = options.type;
    }

    const [intents, total] = await Promise.all([
      this.prisma.intent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.intent.count({ where })
    ]);

    return {
      intents: intents.map(i => this.mapToIntent(i)),
      total,
      page,
      limit
    };
  }

  /**
   * Update intent status
   */
  async updateStatus(id: string, newStatus: IntentStatus): Promise<Intent> {
    const intent = await this.prisma.intent.findUnique({
      where: { id }
    });

    if (!intent) {
      throw new NotFoundError('Intent', id);
    }

    const allowedTransitions = INTENT_STATUS_TRANSITIONS[intent.status];
    if (!allowedTransitions.includes(newStatus)) {
      throw new IntentNotPendingError(id, intent.status);
    }

    const updated = await this.prisma.intent.update({
      where: { id },
      data: { status: newStatus }
    });

    return this.mapToIntent(updated);
  }

  /**
   * Approve an intent
   */
  async approve(id: string): Promise<Intent> {
    return this.updateStatus(id, 'APPROVED');
  }

  /**
   * Reject an intent
   */
  async reject(id: string): Promise<Intent> {
    return this.updateStatus(id, 'REJECTED');
  }

  /**
   * Cancel an intent
   */
  async cancel(id: string): Promise<Intent> {
    return this.updateStatus(id, 'CANCELLED');
  }

  /**
   * Execute an approved intent
   */
  async execute(id: string): Promise<Intent> {
    const intent = await this.getByIdWithDetails(id);

    if (intent.status !== 'APPROVED') {
      throw new IntentNotPendingError(id, intent.status);
    }

    await this.executeIntent(intent);

    return this.updateStatus(id, 'EXECUTED');
  }

  /**
   * Execute the actual intent changes
   */
  private async executeIntent(intent: IntentWithDetails): Promise<void> {
    switch (intent.type) {
      case 'ASSIGN':
        await this.executeAssign(intent);
        break;
      case 'TRANSFER':
        await this.executeTransfer(intent);
        break;
      case 'TERMINATE':
        await this.executeTerminate(intent);
        break;
      case 'UPDATE_COMP':
        await this.executeUpdateComp(intent);
        break;
    }
  }

  private async executeAssign(intent: IntentWithDetails): Promise<void> {
    if (!intent.positionId) {
      throw new ValidationError('Position is required for ASSIGN intent');
    }

    const [actor, position] = await Promise.all([
      this.prisma.actor.findUnique({ where: { id: intent.actorId } }),
      this.prisma.position.findUnique({
        where: { id: intent.positionId },
        include: { node: true }
      })
    ]);

    if (!actor || !position) {
      throw new NotFoundError(actor ? 'Position' : 'Actor', intent.positionId ?? intent.actorId);
    }

    await Promise.all([
      this.prisma.actor.update({
        where: { id: intent.actorId },
        data: {
          currentPositionId: intent.positionId,
          status: 'ACTIVE'
        }
      }),
      this.prisma.position.update({
        where: { id: intent.positionId },
        data: {
          status: 'OCCUPIED',
          currentActorId: intent.actorId
        }
      })
    ]);

    await this.eventStore.append({
      aggregateId: intent.actorId,
      aggregateType: 'Actor',
      eventType: 'ActorAssigned',
      payload: {
        actorId: intent.actorId,
        actorName: actor.name,
        positionId: intent.positionId,
        positionTitle: position.title,
        nodeId: position.nodeId,
        nodeName: position.node.name,
        intentId: intent.id
      },
      metadata: {
        intentType: intent.type,
        executedAt: new Date().toISOString()
      }
    });
  }

  private async executeTransfer(intent: IntentWithDetails): Promise<void> {
    if (!intent.positionId) {
      throw new ValidationError('Target position is required for TRANSFER intent');
    }

    const actor = await this.prisma.actor.findUnique({
      where: { id: intent.actorId },
      include: { currentPosition: true }
    });

    if (!actor) {
      throw new NotFoundError('Actor', intent.actorId);
    }

    const fromPositionId = actor.currentPositionId;
    const toPosition = await this.prisma.position.findUnique({
      where: { id: intent.positionId },
      include: { node: true }
    });

    if (!toPosition) {
      throw new NotFoundError('Position', intent.positionId);
    }

    await Promise.all([
      this.prisma.actor.update({
        where: { id: intent.actorId },
        data: { currentPositionId: intent.positionId }
      }),
      fromPositionId &&
        this.prisma.position.update({
          where: { id: fromPositionId },
          data: { status: 'VACANT', currentActorId: null }
        }),
      this.prisma.position.update({
        where: { id: intent.positionId },
        data: { status: 'OCCUPIED', currentActorId: intent.actorId }
      })
    ].filter(Boolean));

    await this.eventStore.append({
      aggregateId: intent.actorId,
      aggregateType: 'Actor',
      eventType: 'ActorTransferred',
      payload: {
        actorId: intent.actorId,
        actorName: actor.name,
        fromPositionId,
        fromPositionTitle: actor.currentPosition?.title,
        toPositionId: intent.positionId,
        toPositionTitle: toPosition.title,
        intentId: intent.id
      },
      metadata: {
        intentType: intent.type,
        executedAt: new Date().toISOString()
      }
    });
  }

  private async executeTerminate(intent: IntentWithDetails): Promise<void> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: intent.actorId },
      include: { currentPosition: true }
    });

    if (!actor) {
      throw new NotFoundError('Actor', intent.actorId);
    }

    const pendingApprovals = await this.prisma.intent.count({
      where: {
        actorId: intent.actorId,
        status: { in: ['PENDING', 'APPROVED'] }
      }
    });

    await Promise.all([
      this.prisma.actor.update({
        where: { id: intent.actorId },
        data: {
          currentPositionId: null,
          status: 'TERMINATED'
        }
      }),
      actor.currentPositionId &&
        this.prisma.position.update({
          where: { id: actor.currentPositionId },
          data: { status: 'VACANT', currentActorId: null }
        })
    ].filter(Boolean));

    await this.eventStore.append({
      aggregateId: intent.actorId,
      aggregateType: 'Actor',
      eventType: 'ActorTerminated',
      payload: {
        actorId: intent.actorId,
        actorName: actor.name,
        exitType: intent.exitType ?? 'voluntary',
        terminatedAt: new Date().toISOString(),
        pendingApprovalsRedirected: pendingApprovals,
        permissionsRevoked: 0,
        intentId: intent.id
      },
      metadata: {
        intentType: intent.type,
        executedAt: new Date().toISOString()
      }
    });
  }

  private async executeUpdateComp(intent: IntentWithDetails): Promise<void> {
    if (!intent.compPackageId || !intent.positionId) {
      throw new ValidationError('CompPackage and Position are required for UPDATE_COMP intent');
    }

    const [position, newCompPackage] = await Promise.all([
      this.prisma.position.findUnique({
        where: { id: intent.positionId },
        include: { node: true }
      }),
      this.prisma.compPackage.findUnique({
        where: { id: intent.compPackageId }
      })
    ]);

    if (!position) {
      throw new NotFoundError('Position', intent.positionId);
    }

    if (!newCompPackage) {
      throw new NotFoundError('CompPackage', intent.compPackageId);
    }

    await this.prisma.position.update({
      where: { id: intent.positionId },
      data: { compPackageId: intent.compPackageId }
    });

    await this.eventStore.append({
      aggregateId: intent.positionId,
      aggregateType: 'Position',
      eventType: 'CompPackageUpdated',
      payload: {
        positionId: intent.positionId,
        positionTitle: position.title,
        oldCompPackageId: position.compPackageId,
        newCompPackageId: intent.compPackageId,
        newCompPackageName: newCompPackage.name,
        newAnnualCost: newCompPackage.annualCost,
        nodeBudgetRemaining: 0,
        intentId: intent.id
      },
      metadata: {
        intentType: intent.type,
        executedAt: new Date().toISOString()
      }
    });
  }

  /**
   * Record policy evaluation for an intent
   */
  async recordPolicyEvaluation(
    intentId: string,
    evaluation: PolicyEvaluationResult
  ): Promise<void> {
    await this.prisma.policyEvaluation.create({
      data: {
        intentId,
        policy: evaluation.policy,
        passed: evaluation.passed,
        blocked: evaluation.blocked,
        reason: evaluation.reason
      }
    });
  }

  private mapToIntent(record: Prisma.IntentGetPayload<Record<string, never>>): Intent {
    return {
      id: record.id,
      type: record.type,
      status: record.status,
      reason: record.reason,
      actorId: record.actorId,
      positionId: record.positionId,
      compPackageId: record.compPackageId,
      createdById: record.createdById,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }
}
