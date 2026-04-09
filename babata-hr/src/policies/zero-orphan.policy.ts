// Zero-Orphan Policy - BabataHR
// Ensures no orphan nodes exist in the organization hierarchy
// Constitution II: Zero-Orphan Policy

import { PrismaClient } from '@prisma/client';
import { PolicyBlockedError, OrphanDetectedError, NotFoundError } from '../lib/errors.js';
import { NodeType } from '../lib/validation.js';

export interface PolicyContext {
  intentId?: string;
  actorId?: string;
  positionId?: string;
  nodeId?: string;
}

export interface PolicyResult {
  policy: string;
  passed: boolean;
  blocked: boolean;
  reason?: string;
  details?: {
    managedNodes?: Array<{
      nodeId: string;
      name: string;
      alternatives?: Array<{ actorId: string; name: string }>;
    }>;
  };
}

export class ZeroOrphanPolicy {
  constructor(private prisma: PrismaClient) {}

  /**
   * Evaluate if an actor can be terminated
   * An actor cannot be terminated if they manage orphan-eligible nodes
   */
  async evaluateTermination(
    actorId: string,
    context?: PolicyContext
  ): Promise<PolicyResult> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: actorId },
      include: { managedNodes: true }
    });

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    if (actor.managedNodes.length === 0) {
      return {
        policy: 'ZERO_ORPHAN_POLICY',
        passed: true,
        blocked: false,
        reason: 'Actor does not manage any nodes'
      };
    }

    const orphanNodes = await this.checkForOrphanNodes(actorId, actor.managedNodes.map(n => n.id));

    if (orphanNodes.length === 0) {
      return {
        policy: 'ZERO_ORPHAN_POLICY',
        passed: true,
        blocked: false,
        reason: 'All managed nodes can be reassigned'
      };
    }

    const orphanDetails = await Promise.all(
      orphanNodes.map(async node => {
        const alternatives = await this.findAlternativeManagers(node.id);
        return {
          nodeId: node.id,
          name: node.name,
          alternatives
        };
      })
    );

    return {
      policy: 'ZERO_ORPHAN_POLICY',
      passed: false,
      blocked: true,
      reason: `Actor manages ${orphanNodes.length} node(s) that would become orphans`,
      details: {
        managedNodes: orphanDetails
      }
    };
  }

  /**
   * Evaluate if a node's manager can be changed
   */
  async evaluateManagerChange(
    nodeId: string,
    currentManagerId: string | null,
    newManagerId: string | null,
    context?: PolicyContext
  ): Promise<PolicyResult> {
    if (currentManagerId === newManagerId) {
      return {
        policy: 'ZERO_ORPHAN_POLICY',
        passed: true,
        blocked: false,
        reason: 'Manager unchanged'
      };
    }

    if (!currentManagerId && newManagerId) {
      return {
        policy: 'ZERO_ORPHAN_POLICY',
        passed: true,
        blocked: false,
        reason: 'Assigning a manager to previously unmanager node'
      };
    }

    if (currentManagerId && !newManagerId) {
      const node = await this.prisma.node.findUnique({
        where: { id: nodeId },
        include: {
          children: true,
          manager: true
        }
      });

      if (!node) {
        throw new NotFoundError('Node', nodeId);
      }

      const wouldBeOrphan = await this.checkIfNodeWouldBeOrphan(nodeId);

      if (wouldBeOrphan) {
        return {
          policy: 'ZERO_ORPHAN_POLICY',
          passed: false,
          blocked: true,
          reason: `Removing manager from ${node.name} would create orphan nodes`,
          details: {
            managedNodes: [
              {
                nodeId: node.id,
                name: node.name,
                alternatives: []
              }
            ]
          }
        };
      }
    }

    return {
      policy: 'ZERO_ORPHAN_POLICY',
      passed: true,
      blocked: false,
      reason: 'Manager change is safe'
    };
  }

  /**
   * Check if removing a manager would orphan any nodes
   */
  async checkIfNodeWouldBeOrphan(nodeId: string): Promise<boolean> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId },
      include: {
        children: {
          include: { manager: true }
        }
      }
    });

    if (!node) {
      return false;
    }

    for (const child of node.children) {
      if (!child.managerId) {
        return true;
      }
      const childWouldBeOrphan = await this.checkIfNodeWouldBeOrphan(child.id);
      if (childWouldBeOrphan) {
        return true;
      }
    }

    return false;
  }

  /**
   * Find all nodes that would become orphans if an actor is removed
   */
  private async checkForOrphanNodes(
    actorId: string,
    managedNodeIds: string[]
  ): Promise<Array<{ id: string; name: string }>> {
    const orphanNodes: Array<{ id: string; name: string }> = [];

    for (const nodeId of managedNodeIds) {
      const wouldBeOrphan = await this.checkIfNodeWouldBeOrphan(nodeId);
      if (wouldBeOrphan) {
        const node = await this.prisma.node.findUnique({
          where: { id: nodeId },
          select: { id: true, name: true }
        });
        if (node) {
          orphanNodes.push(node);
        }
      }
    }

    return orphanNodes;
  }

  /**
   * Find alternative managers for a node
   */
  private async findAlternativeManagers(
    nodeId: string
  ): Promise<Array<{ actorId: string; name: string }>> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId },
      include: {
        parent: {
          include: {
            manager: {
              select: { id: true, name: true }
            }
          }
        }
      }
    });

    if (!node || !node.parent?.manager) {
      return [];
    }

    const parentManager = node.parent.manager;
    return [{
      actorId: parentManager.id,
      name: parentManager.name
    }];
  }

  /**
   * Validate that a node hierarchy is valid (no orphans)
   */
  async validateHierarchy(nodeIds?: string[]): Promise<{
    valid: boolean;
    orphanNodes: Array<{ id: string; name: string }>;
  }> {
    const whereClause = nodeIds ? { id: { in: nodeIds } } : {};

    const nodes = await this.prisma.node.findMany({
      where: whereClause,
      include: { manager: true }
    });

    const orphanNodes = nodes.filter(node => !node.managerId);

    return {
      valid: orphanNodes.length === 0,
      orphanNodes: orphanNodes.map(n => ({ id: n.id, name: n.name }))
    };
  }

  /**
   * Get nodes that need a manager
   */
  async getNodesWithoutManager(): Promise<Array<{ id: string; name: string; type: NodeType }>> {
    const nodes = await this.prisma.node.findMany({
      where: { managerId: null },
      select: { id: true, name: true, type: true }
    });

    return nodes;
  }
}
