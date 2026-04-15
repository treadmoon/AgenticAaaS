// Actor Service - BabataHR
// Business logic for Actor entity operations

import { PrismaClient, Prisma } from '@prisma/client';
import { Actor, CreateActorInput, UpdateActorInput, ActorWithPosition, canTransitionTo } from '../models/actor.model.js';
import { ActorStatus } from '../lib/validation.js';
import { NotFoundError, ValidationError, ConflictError } from '../lib/errors.js';

export class ActorService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new actor
   */
  async create(input: CreateActorInput): Promise<Actor> {
    const existing = await this.prisma.actor.findUnique({
      where: { email: input.email }
    });

    if (existing) {
      throw new ConflictError('Actor with this email already exists', 'ACTOR_EMAIL_EXISTS', {
        email: input.email
      });
    }

    const actor = await this.prisma.actor.create({
      data: {
        name: input.name,
        email: input.email,
        skillTags: input.skillTags ?? [],
        status: input.status ?? 'ONBOARDING'
      }
    });

    return this.mapToActor(actor);
  }

  /**
   * Get actor by ID
   */
  async getById(id: string): Promise<Actor> {
    const actor = await this.prisma.actor.findUnique({
      where: { id }
    });

    if (!actor) {
      throw new NotFoundError('Actor', id);
    }

    return this.mapToActor(actor);
  }

  /**
   * Get actor by email
   */
  async getByEmail(email: string): Promise<Actor | null> {
    const actor = await this.prisma.actor.findUnique({
      where: { email }
    });

    if (!actor) {
      return null;
    }

    return this.mapToActor(actor);
  }

  /**
   * Get actor by ID with position details
   */
  async getByIdWithPosition(id: string): Promise<ActorWithPosition> {
    const actor = await this.prisma.actor.findUnique({
      where: { id },
      include: {
        currentPosition: {
          include: {
            node: {
              select: { id: true, name: true }
            }
          }
        }
      }
    });

    if (!actor) {
      throw new NotFoundError('Actor', id);
    }

    return {
      ...this.mapToActor(actor),
      currentPosition: actor.currentPosition
        ? {
            id: actor.currentPosition.id,
            title: actor.currentPosition.title,
            nodeId: actor.currentPosition.node.id,
            nodeName: actor.currentPosition.node.name
          }
        : null
    };
  }

  /**
   * List all actors with pagination
   */
  async list(options?: { page?: number; limit?: number; status?: ActorStatus }): Promise<{
    actors: Actor[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ActorWhereInput = {};
    if (options?.status) {
      where.status = options.status;
    }

    const [actors, total] = await Promise.all([
      this.prisma.actor.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.actor.count({ where })
    ]);

    return {
      actors: actors.map(a => this.mapToActor(a)),
      total,
      page,
      limit
    };
  }

  /**
   * Update an actor
   */
  async update(id: string, input: UpdateActorInput): Promise<Actor> {
    const actor = await this.prisma.actor.findUnique({
      where: { id }
    });

    if (!actor) {
      throw new NotFoundError('Actor', id);
    }

    if (input.email && input.email !== actor.email) {
      const existing = await this.prisma.actor.findUnique({
        where: { email: input.email }
      });
      if (existing) {
        throw new ConflictError('Actor with this email already exists', 'ACTOR_EMAIL_EXISTS', {
          email: input.email
        });
      }
    }

    const updated = await this.prisma.actor.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.email !== undefined && { email: input.email }),
        ...(input.skillTags !== undefined && { skillTags: input.skillTags }),
        ...(input.status !== undefined && { status: input.status })
      }
    });

    return this.mapToActor(updated);
  }

  /**
   * Update actor status with validation
   */
  async updateStatus(id: string, newStatus: ActorStatus): Promise<Actor> {
    const actor = await this.prisma.actor.findUnique({
      where: { id }
    });

    if (!actor) {
      throw new NotFoundError('Actor', id);
    }

    if (!canTransitionTo(actor.status, newStatus)) {
      throw new ValidationError(
        `Cannot transition from ${actor.status} to ${newStatus}`,
        {
          actorId: id,
          currentStatus: actor.status,
          attemptedStatus: newStatus
        }
      );
    }

    const updated = await this.prisma.actor.update({
      where: { id },
      data: { status: newStatus }
    });

    return this.mapToActor(updated);
  }

  /**
   * Assign actor to a position
   */
  async assignToPosition(actorId: string, positionId: string): Promise<Actor> {
    const [actor, position] = await Promise.all([
      this.prisma.actor.findUnique({ where: { id: actorId } }),
      this.prisma.position.findUnique({ where: { id: positionId }, include: { currentActor: true } })
    ]);

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    if (!position) {
      throw new NotFoundError('Position', positionId);
    }

    if (position.status === 'OCCUPIED') {
      throw new ConflictError('Position is already occupied', 'POSITION_OCCUPIED', {
        positionId,
        occupiedBy: position.currentActor
      });
    }

    const [updatedActor] = await Promise.all([
      this.prisma.actor.update({
        where: { id: actorId },
        data: { currentPositionId: positionId }
      }),
      this.prisma.position.update({
        where: { id: positionId },
        data: {
          status: 'OCCUPIED',
          currentActor: { connect: { id: actorId } }
        }
      })
    ]);

    return this.mapToActor(updatedActor);
  }

  /**
   * Remove actor from current position
   */
  async removeFromPosition(actorId: string): Promise<Actor> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: actorId },
      include: { currentPosition: true }
    });

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    if (!actor.currentPositionId) {
      return this.mapToActor(actor);
    }

    await Promise.all([
      this.prisma.actor.update({
        where: { id: actorId },
        data: { currentPositionId: null }
      }),
      this.prisma.position.update({
        where: { id: actor.currentPositionId },
        data: {
          status: 'VACANT',
          currentActor: { disconnect: true }
        }
      })
    ]);

    const updated = await this.prisma.actor.findUnique({ where: { id: actorId } });
    return this.mapToActor(updated!);
  }

  /**
   * Delete an actor (soft delete through status)
   */
  async delete(id: string): Promise<void> {
    const actor = await this.prisma.actor.findUnique({
      where: { id }
    });

    if (!actor) {
      throw new NotFoundError('Actor', id);
    }

    await this.prisma.actor.update({
      where: { id },
      data: { status: 'TERMINATED' }
    });
  }

  private mapToActor(record: Prisma.ActorGetPayload<{
    include: { currentPosition: true };
  }> | Prisma.ActorGetPayload<Record<string, never>>): Actor {
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      skillTags: record.skillTags,
      status: record.status,
      currentPositionId: record.currentPositionId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }
}
