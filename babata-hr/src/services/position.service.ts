// Position Service - BabataHR
// Business logic for Position entity operations

import { PrismaClient, Prisma } from '@prisma/client';
import {
  Position,
  CreatePositionInput,
  UpdatePositionInput,
  PositionWithDetails,
  PositionChainItem,
  canTransitionTo
} from '../models/position.model.js';
import { PositionStatus } from '../lib/validation.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';

export class PositionService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new position
   */
  async create(input: CreatePositionInput): Promise<Position> {
    if (input.reportsToId) {
      const parent = await this.prisma.position.findUnique({
        where: { id: input.reportsToId }
      });
      if (!parent) {
        throw new NotFoundError('Parent Position', input.reportsToId);
      }
    }

    if (input.nodeId) {
      const node = await this.prisma.node.findUnique({
        where: { id: input.nodeId }
      });
      if (!node) {
        throw new NotFoundError('Node', input.nodeId);
      }
    }

    const position = await this.prisma.position.create({
      data: {
        title: input.title,
        nodeId: input.nodeId,
        reportsToId: input.reportsToId ?? null,
        proxyId: input.proxyId ?? null,
        compPackageId: input.compPackageId ?? null,
        status: input.status ?? 'VACANT'
      }
    });

    return this.mapToPosition(position);
  }

  /**
   * Get position by ID
   */
  async getById(id: string): Promise<Position> {
    const position = await this.prisma.position.findUnique({
      where: { id }
    });

    if (!position) {
      throw new NotFoundError('Position', id);
    }

    return this.mapToPosition(position);
  }

  /**
   * Get position by ID with full details
   */
  async getByIdWithDetails(id: string): Promise<PositionWithDetails> {
    const position = await this.prisma.position.findUnique({
      where: { id },
      include: {
        node: true,
        reportsTo: {
          select: { id: true, title: true }
        },
        compPackage: {
          select: { id: true, name: true, annualCost: true }
        },
        currentActor: {
          select: { id: true, name: true, email: true }
        },
        proxy: {
          select: { id: true, name: true }
        }
      }
    });

    if (!position) {
      throw new NotFoundError('Position', id);
    }

    return {
      ...this.mapToPosition(position),
      node: position.node
        ? {
            id: position.node.id,
            name: position.node.name,
            type: position.node.type
          }
        : undefined,
      reportsTo: position.reportsTo,
      compPackage: position.compPackage ? {
        ...position.compPackage,
        annualCost: Number(position.compPackage.annualCost)
      } : null,
      currentActor: position.currentActor,
      proxy: position.proxy
    };
  }

  /**
   * List positions with filters
   */
  async list(options?: {
    page?: number;
    limit?: number;
    nodeId?: string;
    status?: PositionStatus;
  }): Promise<{
    positions: Position[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.PositionWhereInput = {};
    if (options?.nodeId) {
      where.nodeId = options.nodeId;
    }
    if (options?.status) {
      where.status = options.status;
    }

    const [positions, total] = await Promise.all([
      this.prisma.position.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.position.count({ where })
    ]);

    return {
      positions: positions.map(p => this.mapToPosition(p)),
      total,
      page,
      limit
    };
  }

  /**
   * Update a position
   */
  async update(id: string, input: UpdatePositionInput): Promise<Position> {
    const position = await this.prisma.position.findUnique({
      where: { id }
    });

    if (!position) {
      throw new NotFoundError('Position', id);
    }

    if (input.status && !canTransitionTo(position.status, input.status)) {
      throw new ValidationError(
        `Cannot transition from ${position.status} to ${input.status}`,
        {
          positionId: id,
          currentStatus: position.status,
          attemptedStatus: input.status
        }
      );
    }

    const updated = await this.prisma.position.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.reportsToId !== undefined && { reportsToId: input.reportsToId }),
        ...(input.proxyId !== undefined && { proxyId: input.proxyId }),
        ...(input.status !== undefined && { status: input.status })
      }
    });

    return this.mapToPosition(updated);
  }

  /**
   * Get the reports-to chain for a position
   * Returns the hierarchy from this position up to the root
   */
  async getReportsChain(positionId: string): Promise<PositionChainItem[]> {
    const chain: PositionChainItem[] = [];
    let currentId: string | null = positionId;

    const visited = new Set<string>();

    // Check if initial position exists
    const initialPosition = await this.prisma.position.findUnique({
      where: { id: positionId },
      include: { node: { select: { id: true, name: true } } }
    });

    if (!initialPosition) {
      throw new NotFoundError('Position', positionId);
    }

    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);

      const position: {
        id: string;
        title: string;
        node: { id: string; name: string };
        reportsToId: string | null;
      } | null = await this.prisma.position.findUnique({
        where: { id: currentId },
        include: {
          node: {
            select: { id: true, name: true }
          }
        }
      });

      if (!position) {
        break;
      }

      chain.push({
        id: position.id,
        title: position.title,
        nodeId: position.node.id,
        nodeName: position.node.name
      });

      currentId = position.reportsToId;
    }

    return chain;
  }

  /**
   * Get all positions under a reports-to chain
   */
  async getSubordinates(reportsToId: string): Promise<Position[]> {
    const positions = await this.prisma.position.findMany({
      where: { reportsToId },
      orderBy: { title: 'asc' }
    });

    return positions.map(p => this.mapToPosition(p));
  }

  /**
   * Get vacant positions under a node
   */
  async getVacantPositions(nodeId: string): Promise<Position[]> {
    const positions = await this.prisma.position.findMany({
      where: {
        nodeId,
        status: 'VACANT'
      },
      orderBy: { title: 'asc' }
    });

    return positions.map(p => this.mapToPosition(p));
  }

  /**
   * Link compensation package to position
   */
  async linkCompPackage(positionId: string, compPackageId: string): Promise<Position> {
    const [position, compPackage] = await Promise.all([
      this.prisma.position.findUnique({ where: { id: positionId } }),
      this.prisma.compPackage.findUnique({ where: { id: compPackageId } })
    ]);

    if (!position) {
      throw new NotFoundError('Position', positionId);
    }

    if (!compPackage) {
      throw new NotFoundError('CompPackage', compPackageId);
    }

    const updated = await this.prisma.position.update({
      where: { id: positionId },
      data: { compPackageId }
    });

    return this.mapToPosition(updated);
  }

  private mapToPosition(
    record: Prisma.PositionGetPayload<Record<string, never>> | Prisma.PositionGetPayload<{
      include: {
        node: true;
        reportsTo: { select: { id: true; title: true } };
        compPackage: { select: { id: true; name: true; annualCost: true } };
        currentActor: { select: { id: true; name: true; email: true } };
        proxy: { select: { id: true; name: true } };
      };
    }>
  ): Position {
    return {
      id: record.id,
      title: record.title,
      status: record.status,
      nodeId: record.nodeId,
      reportsToId: record.reportsToId,
      compPackageId: record.compPackageId,
      proxyId: record.proxyId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }
}
