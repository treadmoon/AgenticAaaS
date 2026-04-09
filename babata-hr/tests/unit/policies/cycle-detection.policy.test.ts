// Cycle Detection Policy Tests
// Tests for circular references in reports_to chain

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { CycleDetectionPolicy } from '../../../src/policies/cycle-detection.policy';

// Mock Prisma Client
const mockPrisma = {
  position: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
};

describe('CycleDetectionPolicy', () => {
  let policy: CycleDetectionPolicy;

  beforeEach(() => {
    vi.clearAllMocks();
    policy = new CycleDetectionPolicy(mockPrisma as unknown as PrismaClient);
  });

  describe('evaluateReportsToChange', () => {
    it('should pass when setting reportsTo to null (root position)', async () => {
      const result = await policy.evaluateReportsToChange('position-1', null);

      expect(result.policy).toBe('CYCLE_DETECTION_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.reason).toBe('Setting position as root (no reports-to)');
    });

    it('should block when position reports to itself', async () => {
      const result = await policy.evaluateReportsToChange('position-1', 'position-1');

      expect(result.policy).toBe('CYCLE_DETECTION_POLICY');
      expect(result.passed).toBe(false);
      expect(result.blocked).toBe(true);
      expect(result.reason).toBe('A position cannot report to itself');
      expect(result.details?.cyclePath).toEqual(['position-1', 'position-1']);
    });

    it('should pass when reports-to relationship is unchanged', async () => {
      mockPrisma.position.findUnique.mockResolvedValue({
        id: 'position-1',
        reportsToId: 'manager-position-1',
      });

      const result = await policy.evaluateReportsToChange(
        'position-1',
        'manager-position-1'
      );

      expect(result.policy).toBe('CYCLE_DETECTION_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.reason).toBe('Reports-to relationship unchanged');
    });

    it('should pass when no cycle is detected - simple chain', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-1') {
          return Promise.resolve({ id: 'position-1', reportsToId: 'old-manager' });
        }
        if (where === 'position-2') {
          return Promise.resolve({ id: 'position-2', reportsToId: 'position-3' });
        }
        if (where === 'position-3') {
          return Promise.resolve({ id: 'position-3', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await policy.evaluateReportsToChange('position-1', 'position-2');

      expect(result.policy).toBe('CYCLE_DETECTION_POLICY');
      expect(result.passed).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.reason).toBe('No cycle detected');
    });

    it('should block when direct cycle is created - A reports to B where B reports to A', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-1') {
          return Promise.resolve({ id: 'position-1', reportsToId: 'old-manager' });
        }
        if (where === 'position-2') {
          // Position 2 already reports to Position 1, so setting 1->2 creates cycle
          return Promise.resolve({ id: 'position-2', reportsToId: 'position-1' });
        }
        return Promise.resolve(null);
      });

      const result = await policy.evaluateReportsToChange('position-1', 'position-2');

      expect(result.policy).toBe('CYCLE_DETECTION_POLICY');
      expect(result.passed).toBe(false);
      expect(result.blocked).toBe(true);
      expect(result.reason).toBe('This change would create a circular reports-to chain');
    });
  });

  describe('detectCycle', () => {
    it('should return cycle path when positionId is reached from newReportsTo chain', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-b') {
          return Promise.resolve({ id: 'position-b', reportsToId: 'position-c' });
        }
        if (where === 'position-c') {
          return Promise.resolve({ id: 'position-c', reportsToId: 'position-a' });
        }
        if (where === 'position-a') {
          return Promise.resolve({ id: 'position-a', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await (policy as any).detectCycle('position-a', 'position-b');

      expect(result).toBeDefined();
      expect(result).toContain('position-b');
    });

    it('should return null when no cycle exists', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-b') {
          return Promise.resolve({ id: 'position-b', reportsToId: 'position-c' });
        }
        if (where === 'position-c') {
          return Promise.resolve({ id: 'position-c', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await (policy as any).detectCycle('position-a', 'position-b');

      expect(result).toBeNull();
    });

    it('should return null when chain leads to non-existent position', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-b') {
          return Promise.resolve({ id: 'position-b', reportsToId: 'nonexistent' });
        }
        return Promise.resolve(null);
      });

      const result = await (policy as any).detectCycle('position-a', 'position-b');

      expect(result).toBeNull();
    });
  });

  describe('validateHierarchy', () => {
    it('should return valid true when no cycles exist', async () => {
      mockPrisma.position.findMany.mockResolvedValue([
        { id: 'position-1', reportsToId: null },
        { id: 'position-2', reportsToId: 'position-1' },
        { id: 'position-3', reportsToId: 'position-2' },
      ]);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(true);
      expect(result.cycles).toHaveLength(0);
    });

    it('should detect simple cycle between two positions', async () => {
      mockPrisma.position.findMany.mockResolvedValue([
        { id: 'position-1', reportsToId: 'position-2' },
        { id: 'position-2', reportsToId: 'position-1' },
      ]);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(false);
      expect(result.cycles.length).toBeGreaterThan(0);
    });

    it('should detect self-reference cycle', async () => {
      mockPrisma.position.findMany.mockResolvedValue([
        { id: 'position-1', reportsToId: 'position-1' },
      ]);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(false);
    });

    it('should detect cycle in longer chain', async () => {
      mockPrisma.position.findMany.mockResolvedValue([
        { id: 'position-1', reportsToId: 'position-2' },
        { id: 'position-2', reportsToId: 'position-3' },
        { id: 'position-3', reportsToId: 'position-1' },
      ]);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(false);
    });

    it('should handle empty position list', async () => {
      mockPrisma.position.findMany.mockResolvedValue([]);

      const result = await policy.validateHierarchy();

      expect(result.valid).toBe(true);
      expect(result.cycles).toHaveLength(0);
    });
  });

  describe('getReportsChain', () => {
    it('should return the full reports chain', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-1') {
          return Promise.resolve({ id: 'position-1', reportsToId: 'position-2' });
        }
        if (where === 'position-2') {
          return Promise.resolve({ id: 'position-2', reportsToId: 'position-3' });
        }
        if (where === 'position-3') {
          return Promise.resolve({ id: 'position-3', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await policy.getReportsChain('position-1');

      expect(result).toEqual(['position-1', 'position-2', 'position-3']);
    });

    it('should return only the position when it has no manager', async () => {
      mockPrisma.position.findUnique.mockResolvedValue({
        id: 'position-1',
        reportsToId: null,
      });

      const result = await policy.getReportsChain('position-1');

      expect(result).toEqual(['position-1']);
    });

    it('should include nonexistent position in chain before breaking', async () => {
      // The algorithm adds currentId to chain BEFORE checking if it exists
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-1') {
          return Promise.resolve({ id: 'position-1', reportsToId: 'nonexistent' });
        }
        // nonexistent doesn't exist
        return Promise.resolve(null);
      });

      const result = await policy.getReportsChain('position-1');

      // The algorithm includes 'nonexistent' in chain before breaking
      expect(result).toEqual(['position-1', 'nonexistent']);
    });
  });

  describe('isInReportsChain', () => {
    it('should return true when position is in ancestor chain', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-3') {
          return Promise.resolve({ id: 'position-3', reportsToId: 'position-2' });
        }
        if (where === 'position-2') {
          return Promise.resolve({ id: 'position-2', reportsToId: 'position-1' });
        }
        if (where === 'position-1') {
          return Promise.resolve({ id: 'position-1', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await policy.isInReportsChain('position-1', 'position-3');

      expect(result).toBe(true);
    });

    it('should return false when position is not in ancestor chain', async () => {
      mockPrisma.position.findUnique.mockImplementation((args: any) => {
        const where = args?.where?.id;
        if (where === 'position-4') {
          return Promise.resolve({ id: 'position-4', reportsToId: 'position-3' });
        }
        if (where === 'position-3') {
          return Promise.resolve({ id: 'position-3', reportsToId: null });
        }
        return Promise.resolve(null);
      });

      const result = await policy.isInReportsChain('position-1', 'position-4');

      expect(result).toBe(false);
    });

    it('should return true when checking if node is in its own chain (includes self)', async () => {
      mockPrisma.position.findUnique.mockResolvedValue({
        id: 'position-1',
        reportsToId: null,
      });

      const result = await policy.isInReportsChain('position-1', 'position-1');

      // The chain includes the starting position, so this returns true
      expect(result).toBe(true);
    });
  });
});
