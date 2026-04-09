// Integration Test Setup - BabataHR
// Shared test configuration for API integration tests

import Fastify, { FastifyInstance } from 'fastify';
import { errorHandler } from '../../src/api/middleware/error.js';

// ============================================================================
// Test App Builder
// ============================================================================

export interface TestAppContext {
  app: FastifyInstance;
}

export async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  // Set error handler
  app.setErrorHandler(errorHandler);

  return app;
}

// ============================================================================
// Mock Data Factories
// ============================================================================

export function createMockActor(overrides: Partial<{
  id: string;
  name: string;
  email: string;
  skillTags: string[];
  status: string;
  currentPositionId: string | null;
}> = {}): any {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'John Doe',
    email: 'john@example.com',
    skillTags: ['typescript', 'node'],
    status: 'ONBOARDING',
    currentPositionId: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides
  };
}

export function createMockPosition(overrides: Partial<{
  id: string;
  title: string;
  nodeId: string;
  status: string;
  reportsToId: string | null;
  compPackageId: string | null;
  proxyId: string | null;
}> = {}): any {
  return {
    id: '660e8400-e29b-41d4-a716-446655440000',
    title: 'Software Engineer',
    nodeId: '770e8400-e29b-41d4-a716-446655440000',
    status: 'VACANT',
    reportsToId: null,
    compPackageId: null,
    proxyId: null,
    roleId: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides
  };
}

export function createMockNode(overrides: Partial<{
  id: string;
  name: string;
  type: string;
  budgetLimit: number;
  hcQuota: number;
  parentId: string | null;
  managerId: string | null;
}> = {}): any {
  return {
    id: '770e8400-e29b-41d4-a716-446655440000',
    name: 'Engineering',
    type: 'DEPARTMENT',
    budgetLimit: 1000000,
    hcQuota: 50,
    parentId: null,
    managerId: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides
  };
}

export function createMockIntent(overrides: Partial<{
  id: string;
  type: string;
  status: string;
  reason: string | null;
  actorId: string;
  positionId: string | null;
  compPackageId: string | null;
  createdById: string;
}> = {}): any {
  return {
    id: '880e8400-e29b-41d4-a716-446655440000',
    type: 'ASSIGN',
    status: 'PENDING',
    reason: null,
    actorId: '550e8400-e29b-41d4-a716-446655440000',
    positionId: null,
    compPackageId: null,
    createdById: '550e8400-e29b-41d4-a716-446655440000',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides
  };
}

export function createMockCompPackage(overrides: Partial<{
  id: string;
  name: string;
  basePay: number;
  bonusRatio: number;
  allowance: number;
  gradeBand: string;
  annualCost: number;
}> = {}): any {
  return {
    id: '990e8400-e29b-41d4-a716-446655440000',
    name: 'Senior Engineer Package',
    basePay: 150000,
    bonusRatio: 0.2,
    allowance: 15000,
    gradeBand: 'B3',
    annualCost: 195000,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides
  };
}

export function createMockSnapshot(overrides: Partial<{
  id: string;
  aggregateId: string;
  aggregateType: string;
  state: Record<string, any>;
  version: number;
  validUntil: Date | null;
}> = {}): any {
  return {
    id: 'bb0e8400-e29b-41d4-a716-446655440000',
    aggregateId: '550e8400-e29b-41d4-a716-446655440000',
    aggregateType: 'Actor',
    state: {
      name: 'John Doe',
      status: 'ACTIVE'
    },
    version: 1,
    validUntil: null,
    createdAt: new Date('2024-01-01'),
    ...overrides
  };
}
