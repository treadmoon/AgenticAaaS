// Actor Model - BabataHR
// Domain model for employee/actor entities

import { ActorStatus } from '../lib/validation.js';

export interface Actor {
  id: string;
  name: string;
  email: string;
  skillTags: string[];
  status: ActorStatus;
  currentPositionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateActorInput {
  name: string;
  email: string;
  skillTags?: string[];
  status?: ActorStatus;
}

export interface UpdateActorInput {
  name?: string;
  email?: string;
  skillTags?: string[];
  status?: ActorStatus;
}

export interface ActorWithPosition extends Actor {
  currentPosition?: {
    id: string;
    title: string;
    nodeId: string;
    nodeName: string;
  } | null;
}

export const ACTOR_STATUS_TRANSITIONS: Record<ActorStatus, ActorStatus[]> = {
  ONBOARDING: ['ACTIVE', 'TERMINATED'],
  ACTIVE: ['INACTIVE', 'OFFBOARDING', 'TERMINATED'],
  INACTIVE: ['ACTIVE', 'OFFBOARDING', 'TERMINATED'],
  OFFBOARDING: ['ACTIVE', 'TERMINATED'],
  TERMINATED: []
};

export function canTransitionTo(currentStatus: ActorStatus, newStatus: ActorStatus): boolean {
  return ACTOR_STATUS_TRANSITIONS[currentStatus].includes(newStatus);
}
