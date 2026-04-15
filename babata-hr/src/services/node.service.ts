// Node Service - BabataHR
// Business logic for Node entity operations

import { PrismaClient, Prisma } from '@prisma/client';
import { Node, CreateNodeInput, UpdateNodeInput, NodeWithRelations, BudgetBucket, HCBucket, canBeParentOf } from '../models/node.model.js';
import { NodeType } from '../lib/validation.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';
import { createBudgetBucket, createHCBucket } from './budget.service.js';

export class NodeService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new node
   */
  async create(input: CreateNodeInput): Promise<Node> {
    if (input.parentId) {
      const parent = await this.prisma.node.findUnique({
        where: { id: input.parentId }
      });

      if (!parent) {
        throw new NotFoundError('Parent Node', input.parentId);
      }

      if (!canBeParentOf(parent.type, input.type)) {
        throw new ValidationError(
          `A ${parent.type} cannot have a ${input.type} as child`,
          {
            parentType: parent.type,
            childType: input.type
          }
        );
      }
    }

    if (input.managerId) {
      const manager = await this.prisma.actor.findUnique({
        where: { id: input.managerId }
      });
      if (!manager) {
        throw new NotFoundError('Manager Actor', input.managerId);
      }
    }

    const node = await this.prisma.node.create({
      data: {
        name: input.name,
        type: input.type,
        budgetLimit: input.budgetLimit,
        hcQuota: input.hcQuota,
        parentId: input.parentId ?? null,
        managerId: input.managerId ?? null
      }
    });

    return this.mapToNode(node);
  }

  /**
   * Get node by ID
   */
  async getById(id: string): Promise<Node> {
    const node = await this.prisma.node.findUnique({
      where: { id }
    });

    if (!node) {
      throw new NotFoundError('Node', id);
    }

    return this.mapToNode(node);
  }

  /**
   * Get node by ID with relations
   */
  async getByIdWithRelations(id: string): Promise<NodeWithRelations> {
    const node = await this.prisma.node.findUnique({
      where: { id },
      include: {
        parent: true,
        manager: {
          select: { id: true, name: true, email: true }
        },
        children: {
          orderBy: { name: 'asc' }
        },
        positions: {
          select: { id: true, title: true, status: true }
        }
      }
    });

    if (!node) {
      throw new NotFoundError('Node', id);
    }

    return {
      ...this.mapToNode(node),
      parent: node.parent,
      manager: node.manager,
      children: node.children.map(c => this.mapToNode(c)),
      positions: node.positions
    };
  }

  /**
   * List all nodes with filters
   */
  async list(options?: {
    page?: number;
    limit?: number;
    type?: NodeType;
    parentId?: string | null;
  }): Promise<{
    nodes: Node[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.NodeWhereInput = {};
    if (options?.type) {
      where.type = options.type;
    }
    if (options?.parentId !== undefined) {
      where.parentId = options.parentId;
    }

    const [nodes, total] = await Promise.all([
      this.prisma.node.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' }
      }),
      this.prisma.node.count({ where })
    ]);

    return {
      nodes: nodes.map(n => this.mapToNode(n)),
      total,
      page,
      limit
    };
  }

  /**
   * Get root nodes (company level)
   */
  async getRootNodes(): Promise<Node[]> {
    const nodes = await this.prisma.node.findMany({
      where: { parentId: null },
      orderBy: { name: 'asc' }
    });

    return nodes.map(n => this.mapToNode(n));
  }

  /**
   * Get children of a node
   */
  async getChildren(parentId: string): Promise<Node[]> {
    const parent = await this.prisma.node.findUnique({ where: { id: parentId } });
    if (!parent) {
      throw new NotFoundError('Node', parentId);
    }

    const nodes = await this.prisma.node.findMany({
      where: { parentId },
      orderBy: { name: 'asc' }
    });

    return nodes.map(n => this.mapToNode(n));
  }

  /**
   * Update a node
   */
  async update(id: string, input: UpdateNodeInput): Promise<Node> {
    const node = await this.prisma.node.findUnique({
      where: { id }
    });

    if (!node) {
      throw new NotFoundError('Node', id);
    }

    if (input.managerId) {
      const manager = await this.prisma.actor.findUnique({
        where: { id: input.managerId }
      });
      if (!manager) {
        throw new NotFoundError('Manager Actor', input.managerId);
      }
    }

    const updated = await this.prisma.node.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.budgetLimit !== undefined && { budgetLimit: input.budgetLimit }),
        ...(input.hcQuota !== undefined && { hcQuota: input.hcQuota }),
        ...(input.managerId !== undefined && { managerId: input.managerId })
      }
    });

    return this.mapToNode(updated);
  }

  /**
   * Get budget bucket for a node
   */
  async getBudgetBucket(nodeId: string): Promise<BudgetBucket> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId }
    });

    if (!node) {
      throw new NotFoundError('Node', nodeId);
    }

    const positionsWithComp = await this.prisma.position.findMany({
      where: {
        nodeId,
        compPackageId: { not: null }
      },
      include: {
        compPackage: {
          select: { annualCost: true }
        }
      }
    });

    const allocations = positionsWithComp
      .filter(p => p.compPackage)
      .map(p => ({
        nodeId,
        annualCost: Number(p.compPackage!.annualCost)
      }));

    return createBudgetBucket(node.id, node.name, Number(node.budgetLimit), allocations);
  }

  /**
   * Get HC bucket for a node
   */
  async getHCBucket(nodeId: string): Promise<HCBucket> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId }
    });

    if (!node) {
      throw new NotFoundError('Node', nodeId);
    }

    const positionsWithActors = await this.prisma.position.count({
      where: {
        nodeId,
        status: 'OCCUPIED'
      }
    });

    const allocations = [{ nodeId, count: positionsWithActors }];

    return createHCBucket(node.id, node.name, node.hcQuota, allocations);
  }

  /**
   * Get all descendant nodes (children, grandchildren, etc.)
   */
  async getDescendants(nodeId: string): Promise<Node[]> {
    const descendants: Node[] = [];
    const queue: string[] = [nodeId];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      if (visited.has(currentId)) continue;
      visited.add(currentId);

      const children = await this.prisma.node.findMany({
        where: { parentId: currentId }
      });

      for (const child of children) {
        descendants.push(this.mapToNode(child));
        queue.push(child.id);
      }
    }

    return descendants;
  }

  private mapToNode(
    record: Prisma.NodeGetPayload<Record<string, never>> | Prisma.NodeGetPayload<{
      include: {
        parent: true;
        manager: { select: { id: true; name: true; email: true } };
        children: true;
        positions: { select: { id: true; title: true; status: true } };
      };
    }>
  ): Node {
    return {
      id: record.id,
      name: record.name,
      type: record.type,
      budgetLimit: Number(record.budgetLimit),
      hcQuota: record.hcQuota,
      parentId: record.parentId,
      managerId: record.managerId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }
}
