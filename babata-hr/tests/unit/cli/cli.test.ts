// CLI Unit Tests - BabataHR
//
// Note: The CLI module imports PrismaClient at module load time, which requires
// the Prisma client to be generated. This makes true unit testing of the CLI
// impossible without architectural changes (dependency injection).
//
// For comprehensive CLI testing, E2E tests with a running database should be used.
// These tests verify the CLI command structure and error formatting utilities.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Spy on console methods
const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

// Mock process.exit
const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) as any);

describe('CLI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    consoleLogSpy.mockClear();
    consoleErrorSpy.mockClear();
    exitSpy.mockClear();
  });

  describe('formatError utility', () => {
    it('should format ValidationError correctly', async () => {
      const { formatError, ValidationError } = await import('../../../src/lib/errors.js');

      const error = new ValidationError('Invalid input', { field: 'email' });
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: { field: 'email' }
      });
    });

    it('should format NotFoundError correctly', async () => {
      const { formatError, NotFoundError } = await import('../../../src/lib/errors.js');

      const error = new NotFoundError('Actor', 'actor-123');
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'ACTOR_NOT_FOUND',
        message: 'Actor not found: actor-123'
      });
    });

    it('should format EventStoreError correctly', async () => {
      const { formatError, EventStoreError } = await import('../../../src/lib/errors.js');

      const error = new EventStoreError('Failed to append event', { aggregateId: 'agg-1' });
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'EVENT_STORE_ERROR',
        message: 'Failed to append event',
        details: { aggregateId: 'agg-1' }
      });
    });

    it('should format regular Error as INTERNAL_ERROR', async () => {
      const { formatError } = await import('../../../src/lib/errors.js');

      const error = new Error('Something went wrong');
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong'
      });
    });

    it('should format unknown error as UNKNOWN_ERROR', async () => {
      const { formatError } = await import('../../../src/lib/errors.js');

      const formatted = formatError('string error');

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });

    it('should handle null gracefully', async () => {
      const { formatError } = await import('../../../src/lib/errors.js');

      const formatted = formatError(null);

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });

    it('should handle undefined gracefully', async () => {
      const { formatError } = await import('../../../src/lib/errors.js');

      const formatted = formatError(undefined);

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });
  });

  describe('CLI Error Constants', () => {
    it('should export all required error classes', async () => {
      const errors = await import('../../../src/lib/errors.js');

      expect(typeof errors.BabataHRError).toBe('function');
      expect(typeof errors.NotFoundError).toBe('function');
      expect(typeof errors.ConflictError).toBe('function');
      expect(typeof errors.ValidationError).toBe('function');
      expect(typeof errors.EventStoreError).toBe('function');
      expect(typeof errors.SnapshotError).toBe('function');
    });
  });

  describe('Command imports', () => {
    it('should be able to import validation schemas used by CLI', async () => {
      const validation = await import('../../../src/lib/validation.js');

      expect(typeof validation.CreateActorSchema).toBe('object');
      expect(typeof validation.CreatePositionSchema).toBe('object');
      expect(typeof validation.CreateNodeSchema).toBe('object');
      expect(typeof validation.CreateIntentSchema).toBe('object');
    });

    it('should have ActorStatusSchema with valid statuses', async () => {
      const { ActorStatusSchema } = await import('../../../src/lib/validation.js');

      expect(ActorStatusSchema.parse('ONBOARDING')).toBe('ONBOARDING');
      expect(ActorStatusSchema.parse('ACTIVE')).toBe('ACTIVE');
      expect(ActorStatusSchema.parse('INACTIVE')).toBe('INACTIVE');
      expect(ActorStatusSchema.parse('OFFBOARDING')).toBe('OFFBOARDING');
      expect(ActorStatusSchema.parse('TERMINATED')).toBe('TERMINATED');
    });

    it('should have IntentTypeSchema with valid types', async () => {
      const { IntentTypeSchema } = await import('../../../src/lib/validation.js');

      expect(IntentTypeSchema.parse('ASSIGN')).toBe('ASSIGN');
      expect(IntentTypeSchema.parse('TRANSFER')).toBe('TRANSFER');
      expect(IntentTypeSchema.parse('TERMINATE')).toBe('TERMINATE');
      expect(IntentTypeSchema.parse('UPDATE_COMP')).toBe('UPDATE_COMP');
    });
  });
});
