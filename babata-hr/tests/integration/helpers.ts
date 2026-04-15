// Integration Test Helpers - BabataHR
// Shared mock factories and types for integration tests

import { vi } from 'vitest';
import { createMockActor, createMockPosition, createMockNode, createMockIntent, createMockCompPackage, createMockSnapshot } from './setup.js';

// ============================================================================
// Mock Prisma Client
// ============================================================================

export interface MockPrisma {
  actor: any;
  position: any;
  node: any;
  intent: any;
  compPackage: any;
  snapshot: any;
  event: any;
  eventStore: any;
  policyEvaluation: any;
}

export function createMockPrisma(): MockPrisma {
  return {
    actor: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    position: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    node: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    intent: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    compPackage: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    snapshot: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    eventStore: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    policyEvaluation: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  };
}

// Re-export mock factories from setup
export { createMockActor, createMockPosition, createMockNode, createMockIntent, createMockCompPackage, createMockSnapshot };
