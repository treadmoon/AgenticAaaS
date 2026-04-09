// Budget Service - BabataHR
// Shared budget and cost calculation utilities

import { BudgetBucket, HCBucket } from '../models/node.model.js';
import { calculateAnnualCost } from '../models/comp-package.model.js';

export interface BudgetAllocation {
  nodeId: string;
  annualCost: number;
}

export interface HCAllocation {
  nodeId: string;
  count: number;
}

/**
 * Calculate budget utilization for a node
 */
export function calculateBudgetUtilization(
  totalBudget: number,
  allocated: number
): { remaining: number; utilizationRate: number } {
  const remaining = totalBudget - allocated;
  const utilizationRate = totalBudget > 0 ? allocated / totalBudget : 0;

  return {
    remaining: Number(remaining.toFixed(2)),
    utilizationRate: Number(utilizationRate.toFixed(4))
  };
}

/**
 * Calculate HC utilization for a node
 */
export function calculateHCUtilization(
  totalHC: number,
  allocated: number
): { remaining: number; utilizationRate: number } {
  const remaining = totalHC - allocated;
  const utilizationRate = totalHC > 0 ? allocated / totalHC : 0;

  return {
    remaining,
    utilizationRate: Number(utilizationRate.toFixed(4))
  };
}

/**
 * Create a BudgetBucket from node info and allocations
 */
export function createBudgetBucket(
  nodeId: string,
  nodeName: string,
  budgetLimit: number,
  allocations: BudgetAllocation[]
): BudgetBucket {
  const totalAllocated = allocations
    .filter(a => a.nodeId === nodeId)
    .reduce((sum, a) => sum + a.annualCost, 0);

  const { remaining, utilizationRate } = calculateBudgetUtilization(budgetLimit, totalAllocated);

  return {
    nodeId,
    nodeName,
    totalBudget: Number(budgetLimit.toFixed(2)),
    allocatedBudget: Number(totalAllocated.toFixed(2)),
    remainingBudget: remaining,
    utilizationRate
  };
}

/**
 * Create an HCBucket from node info and allocations
 */
export function createHCBucket(
  nodeId: string,
  nodeName: string,
  hcQuota: number,
  allocations: HCAllocation[]
): HCBucket {
  const totalAllocated = allocations
    .filter(a => a.nodeId === nodeId)
    .reduce((sum, a) => sum + a.count, 0);

  const { remaining, utilizationRate } = calculateHCUtilization(hcQuota, totalAllocated);

  return {
    nodeId,
    nodeName,
    totalHC: hcQuota,
    allocatedHC: totalAllocated,
    remainingHC: remaining,
    utilizationRate
  };
}

/**
 * Check if a budget allocation would exceed the node's limit
 */
export function wouldExceedBudget(
  nodeBudgetLimit: number,
  currentAllocated: number,
  newAllocation: number
): boolean {
  return currentAllocated + newAllocation > nodeBudgetLimit;
}

/**
 * Check if adding an HC allocation would exceed the node's quota
 */
export function wouldExceedHC(
  nodeHCQuota: number,
  currentAllocated: number,
  newAllocation: number = 1
): boolean {
  return currentAllocated + newAllocation > nodeHCQuota;
}

/**
 * Calculate total annual cost for a comp package
 */
export function calculatePositionAnnualCost(
  basePay: number,
  bonusRatio: number,
  allowance: number
): number {
  return calculateAnnualCost(basePay, bonusRatio, allowance);
}
