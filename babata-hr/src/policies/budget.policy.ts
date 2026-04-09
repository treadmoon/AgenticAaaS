// Budget Policy - BabataHR
// Ensures budget constraints are respected for compensation changes
// Constitution IV: Cost-Awareness

import { PrismaClient } from '@prisma/client';
import { BudgetExceededError, NotFoundError } from '../lib/errors.js';

export interface PolicyContext {
  intentId?: string;
  actorId?: string;
  positionId?: string;
  nodeId?: string;
  compPackageId?: string;
}

export interface PolicyResult {
  policy: string;
  passed: boolean;
  blocked: boolean;
  reason?: string;
  details?: {
    currentUtilization?: string;
    projectedUtilization?: string;
    excessAmount?: number;
  };
}

export class BudgetPolicy {
  constructor(private prisma: PrismaClient) {}

  /**
   * Evaluate if adding a comp package to a position would exceed budget
   */
  async evaluateCompPackageLink(
    positionId: string,
    compPackageId: string,
    context?: PolicyContext
  ): Promise<PolicyResult> {
    const [position, compPackage] = await Promise.all([
      this.prisma.position.findUnique({
        where: { id: positionId },
        include: { node: true }
      }),
      this.prisma.compPackage.findUnique({
        where: { id: compPackageId }
      })
    ]);

    const node = await this.prisma.node.findUnique({
      where: { id: position?.nodeId }
    });

    if (!position) {
      throw new NotFoundError('Position', positionId);
    }

    if (!compPackage) {
      throw new NotFoundError('CompPackage', compPackageId);
    }

    if (!node) {
      throw new NotFoundError('Node', position.nodeId);
    }

    const nodeBudgetLimit = Number(node.budgetLimit);

    const currentAllocated = await this.calculateNodeAllocatedBudget(node.id);
    const currentUtilization = nodeBudgetLimit > 0
      ? ((currentAllocated / nodeBudgetLimit) * 100).toFixed(2) + '%'
      : '0%';

    const oldCompCost = position.compPackageId
      ? await this.getCompPackageAnnualCost(position.compPackageId)
      : 0;
    const newCost = Number(compPackage.annualCost);
    const deltaCost = newCost - oldCompCost;

    const projectedAllocated = currentAllocated + deltaCost;
    const projectedUtilization = nodeBudgetLimit > 0
      ? ((projectedAllocated / nodeBudgetLimit) * 100).toFixed(2) + '%'
      : '0%';

    if (projectedAllocated > nodeBudgetLimit) {
      return {
        policy: 'BUDGET_POLICY',
        passed: false,
        blocked: true,
        reason: `Adding this compensation package would exceed the node budget by ${deltaCost.toFixed(2)}`,
        details: {
          currentUtilization,
          projectedUtilization,
          excessAmount: deltaCost
        }
      };
    }

    return {
      policy: 'BUDGET_POLICY',
      passed: true,
      blocked: false,
      reason: 'Compensation package is within budget',
      details: {
        currentUtilization,
        projectedUtilization
      }
    };
  }

  /**
   * Evaluate if updating an actor's compensation would exceed budget
   */
  async evaluateCompensationUpdate(
    actorId: string,
    newCompPackageId: string,
    context?: PolicyContext
  ): Promise<PolicyResult> {
    const actor = await this.prisma.actor.findUnique({
      where: { id: actorId },
      include: { currentPosition: true }
    });

    if (!actor) {
      throw new NotFoundError('Actor', actorId);
    }

    if (!actor.currentPositionId) {
      return {
        policy: 'BUDGET_POLICY',
        passed: true,
        blocked: false,
        reason: 'Actor has no position, budget policy not applicable'
      };
    }

    return this.evaluateCompPackageLink(
      actor.currentPositionId,
      newCompPackageId,
      context
    );
  }

  /**
   * Get current budget utilization for a node
   */
  async getBudgetUtilization(nodeId: string): Promise<{
    nodeId: string;
    nodeName: string;
    budgetLimit: number;
    allocatedBudget: number;
    remainingBudget: number;
    utilizationRate: number;
  }> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId }
    });

    if (!node) {
      throw new NotFoundError('Node', nodeId);
    }

    const budgetLimit = Number(node.budgetLimit);
    const allocatedBudget = await this.calculateNodeAllocatedBudget(nodeId);
    const remainingBudget = budgetLimit - allocatedBudget;
    const utilizationRate = budgetLimit > 0
      ? Number((allocatedBudget / budgetLimit).toFixed(4))
      : 0;

    return {
      nodeId,
      nodeName: node.name,
      budgetLimit,
      allocatedBudget: Number(allocatedBudget.toFixed(2)),
      remainingBudget: Number(remainingBudget.toFixed(2)),
      utilizationRate
    };
  }

  /**
   * Check if a node has sufficient budget for a given cost
   */
  async hasSufficientBudget(
    nodeId: string,
    additionalCost: number
  ): Promise<boolean> {
    const utilization = await this.getBudgetUtilization(nodeId);
    return utilization.remainingBudget >= additionalCost;
  }

  /**
   * Calculate total allocated budget for a node
   * Includes direct positions and descendant node positions
   */
  private async calculateNodeAllocatedBudget(nodeId: string): Promise<number> {
    const node = await this.prisma.node.findUnique({
      where: { id: nodeId },
      include: { children: true }
    });

    if (!node) {
      return 0;
    }

    const positionCosts = await this.prisma.position.aggregate({
      where: {
        nodeId,
        compPackageId: { not: null }
      },
      _sum: {
        compPackage: {
          select: { annualCost: true }
        }
      }
    });

    let totalCost = Number(positionCosts._sum.compPackage?.annualCost ?? 0);

    for (const child of node.children) {
      totalCost += await this.calculateNodeAllocatedBudget(child.id);
    }

    return totalCost;
  }

  /**
   * Get annual cost of a comp package
   */
  private async getCompPackageAnnualCost(compPackageId: string): Promise<number> {
    const compPackage = await this.prisma.compPackage.findUnique({
      where: { id: compPackageId }
    });

    return compPackage ? Number(compPackage.annualCost) : 0;
  }
}
