// Node Model - BabataHR
// Domain model for organizational nodes (Company, Division, Department, Team)

import { NodeType } from '../lib/validation.js';

export interface Node {
  id: string;
  name: string;
  type: NodeType;
  budgetLimit: number;
  hcQuota: number;
  parentId: string | null;
  managerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateNodeInput {
  name: string;
  type: NodeType;
  budgetLimit: number;
  hcQuota: number;
  parentId?: string | null;
  managerId?: string | null;
}

export interface UpdateNodeInput {
  name?: string;
  budgetLimit?: number;
  hcQuota?: number;
  managerId?: string | null;
}

export interface NodeWithRelations extends Node {
  parent?: {
    id: string;
    name: string;
    type: NodeType;
  } | null;
  manager?: {
    id: string;
    name: string;
    email: string;
  } | null;
  children?: Node[];
  positions?: {
    id: string;
    title: string;
    status: string;
  }[];
}

export interface BudgetBucket {
  nodeId: string;
  nodeName: string;
  totalBudget: number;
  allocatedBudget: number;
  remainingBudget: number;
  utilizationRate: number;
}

export interface HCBucket {
  nodeId: string;
  nodeName: string;
  totalHC: number;
  allocatedHC: number;
  remainingHC: number;
  utilizationRate: number;
}

export const NODE_TYPE_HIERARCHY: Record<NodeType, number> = {
  COMPANY: 1,
  DIVISION: 2,
  DEPARTMENT: 3,
  TEAM: 4
};

export function getNodeLevel(type: NodeType): number {
  return NODE_TYPE_HIERARCHY[type];
}

export function canBeParentOf(parentType: NodeType, childType: NodeType): boolean {
  return NODE_TYPE_HIERARCHY[parentType] < NODE_TYPE_HIERARCHY[childType];
}
