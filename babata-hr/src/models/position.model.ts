// Position Model - BabataHR
// Domain model for position/job title entities

import { PositionStatus } from '../lib/validation.js';

export interface Position {
  id: string;
  title: string;
  status: PositionStatus;
  nodeId: string;
  reportsToId: string | null;
  compPackageId: string | null;
  proxyId: string | null;
  currentActorId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePositionInput {
  title: string;
  nodeId: string;
  reportsToId?: string | null;
  proxyId?: string | null;
  compPackageId?: string | null;
  status?: PositionStatus;
}

export interface UpdatePositionInput {
  title?: string;
  reportsToId?: string | null;
  proxyId?: string | null;
  status?: PositionStatus;
}

export interface PositionWithDetails extends Position {
  node?: {
    id: string;
    name: string;
    type: string;
  };
  reportsTo?: {
    id: string;
    title: string;
  } | null;
  compPackage?: {
    id: string;
    name: string;
    annualCost: number;
  } | null;
  currentActor?: {
    id: string;
    name: string;
    email: string;
  } | null;
  proxy?: {
    id: string;
    name: string;
  } | null;
}

export interface PositionChainItem {
  id: string;
  title: string;
  nodeId: string;
  nodeName: string;
}

export const POSITION_STATUS_TRANSITIONS: Record<PositionStatus, PositionStatus[]> = {
  VACANT: ['OCCUPIED', 'ARCHIVED'],
  OCCUPIED: ['VACANT', 'ARCHIVED'],
  ARCHIVED: ['VACANT']
};

export function canTransitionTo(currentStatus: PositionStatus, newStatus: PositionStatus): boolean {
  return POSITION_STATUS_TRANSITIONS[currentStatus].includes(newStatus);
}
