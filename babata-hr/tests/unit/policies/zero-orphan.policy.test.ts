// Zero-Orphan Policy Tests
// Tests for orphan employee detection when manager terminates

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ZeroOrphanPolicy } from '../../../src/policies/zero-orphan.policy';
import { NotFoundError } from '../../../src/lib/errors';

describe('ZeroOrphanPolicy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('evaluateTermination', () => {
    it('should pass when actor does not manage any nodes', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn().mockResolvedValue({ id: 'actor-1', name: 'John', managedNodes: [] }) },
        node: { findUnique: vi.fn(), findMany: vi.fn() },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.evaluateTermination('actor-1');

      expect(result.policy).toBe('ZERO_ORPHAN_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.reason).toBe('Actor does not manage any nodes');
    });

    it('should throw NotFoundError when actor does not exist', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn().mockResolvedValue(null) },
        node: { findUnique: vi.fn(), findMany: vi.fn() },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      await expect(policy.evaluateTermination('nonexistent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('evaluateManagerChange', () => {
    it('should pass when manager is unchanged', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: { findUnique: vi.fn(), findMany: vi.fn() },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.evaluateManagerChange('node-1', 'manager-1', 'manager-1');

      expect(result.policy).toBe('ZERO_ORPHAN_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
    });

    it('should pass when assigning a manager to previously unmanager node', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: { findUnique: vi.fn(), findMany: vi.fn() },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.evaluateManagerChange('node-1', null, 'manager-1');

      expect(result.passed).toBe(true);
      expect(result.reason).toBe('Assigning a manager to previously unmanager node');
    });

    it('should throw NotFoundError when node does not exist during manager removal', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: { findUnique: vi.fn().mockResolvedValue(null), findMany: vi.fn() },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      await expect(
        policy.evaluateManagerChange('nonexistent', 'manager-1', null)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('validateHierarchy', () => {
    it('should return valid true when no orphan nodes exist', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'node-1', name: 'Node 1', managerId: 'manager-1' },
            { id: 'node-2', name: 'Node 2', managerId: 'manager-2' },
          ]),
        },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(true);
      expect(result.orphanNodes).toHaveLength(0);
    });

    it('should return valid false when orphan nodes exist', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'node-1', name: 'Node 1', managerId: null },
            { id: 'node-2', name: 'Node 2', managerId: null },
          ]),
        },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(false);
      expect(result.orphanNodes).toHaveLength(2);
    });
  });

  describe('getNodesWithoutManager', () => {
    it('should return nodes without managers', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'node-1', name: 'Orphan 1', type: 'DEPARTMENT' as const },
          ]),
        },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.getNodesWithoutManager();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('node-1');
    });

    it('should return empty array when all nodes have managers', async () => {
      const mockPrisma = {
        actor: { findUnique: vi.fn() },
        node: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      };
      const policy = new ZeroOrphanPolicy(mockPrisma as any);

      const result = await policy.getNodesWithoutManager();

      expect(result).toHaveLength(0);
    });
  });
});
