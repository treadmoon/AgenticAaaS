// Error Classes Unit Tests - BabataHR

import { describe, it, expect } from 'vitest';
import {
  BabataHRError,
  NotFoundError,
  ConflictError,
  ValidationError,
  PolicyBlockedError,
  OrphanDetectedError,
  BudgetExceededError,
  CycleDetectedError,
  ActorAlreadyTerminatedError,
  PositionOccupiedError,
  PositionVacantError,
  IntentNotPendingError,
  EventStoreError,
  SnapshotError,
  isBabataHRError,
  formatError
} from '../../../src/lib/errors.js';

describe('Error Classes', () => {
  // ============================================================================
  // Base Error Class Tests
  // ============================================================================

  describe('BabataHRError', () => {
    it('should create error with all properties', () => {
      const error = new BabataHRError('Test error', 'TEST_ERROR', 400, { key: 'value' });

      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.statusCode).toBe(400);
      expect(error.details).toEqual({ key: 'value' });
      expect(error.name).toBe('BabataHRError');
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(BabataHRError);
    });

    it('should have default statusCode of 500', () => {
      const error = new BabataHRError('Test error', 'TEST_ERROR');
      expect(error.statusCode).toBe(500);
    });

    it('should have undefined details when not provided', () => {
      const error = new BabataHRError('Test error', 'TEST_ERROR');
      expect(error.details).toBeUndefined();
    });

    it('should capture stack trace', () => {
      const error = new BabataHRError('Test error', 'TEST_ERROR');
      expect(error.stack).toBeDefined();
    });
  });

  // ============================================================================
  // Entity Error Tests
  // ============================================================================

  describe('NotFoundError', () => {
    it('should create error with entity and id', () => {
      const error = new NotFoundError('Actor', '123');

      expect(error.message).toBe('Actor not found: 123');
      expect(error.code).toBe('ACTOR_NOT_FOUND');
      expect(error.statusCode).toBe(404);
      expect(error.name).toBe('BabataHRError');
    });

    it('should format entity name in uppercase for code', () => {
      const error = new NotFoundError('Position', '456');
      expect(error.code).toBe('POSITION_NOT_FOUND');
    });

    it('should be instance of BabataHRError', () => {
      const error = new NotFoundError('Actor', '123');
      expect(error).toBeInstanceOf(BabataHRError);
      expect(error).toBeInstanceOf(Error);
    });
  });

  describe('ConflictError', () => {
    it('should create error with message and code', () => {
      const error = new ConflictError('Resource conflict', 'RESOURCE_CONFLICT');

      expect(error.message).toBe('Resource conflict');
      expect(error.code).toBe('RESOURCE_CONFLICT');
      expect(error.statusCode).toBe(409);
    });

    it('should accept optional details', () => {
      const error = new ConflictError('Conflict', 'CONFLICT', { field: 'email' });

      expect(error.details).toEqual({ field: 'email' });
    });
  });

  describe('ValidationError', () => {
    it('should create validation error with message', () => {
      const error = new ValidationError('Invalid input');

      expect(error.message).toBe('Invalid input');
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.statusCode).toBe(400);
    });

    it('should accept optional details', () => {
      const error = new ValidationError('Invalid fields', { fields: ['name', 'email'] });

      expect(error.details).toEqual({ fields: ['name', 'email'] });
    });
  });

  // ============================================================================
  // Policy Error Tests
  // ============================================================================

  describe('PolicyBlockedError', () => {
    it('should create error with policy name', () => {
      const error = new PolicyBlockedError('Action blocked by policy', 'MyPolicy');

      expect(error.message).toBe('Action blocked by policy');
      expect(error.policy).toBe('MyPolicy');
      expect(error.blocked).toBe(true);
      expect(error.code).toBe('POLICY_BLOCKED');
      expect(error.statusCode).toBe(409);
    });

    it('should include policy in details', () => {
      const error = new PolicyBlockedError('Blocked', 'TestPolicy', true, { extra: 'data' });

      expect(error.details).toEqual({
        policy: 'TestPolicy',
        blocked: true,
        extra: 'data'
      });
    });

    it('should allow blocked to be false', () => {
      const error = new PolicyBlockedError('Allowed', 'MyPolicy', false);

      expect(error.blocked).toBe(false);
    });
  });

  describe('OrphanDetectedError', () => {
    it('should create orphan error with default code', () => {
      const error = new OrphanDetectedError('Orphan nodes detected');

      expect(error.message).toBe('Orphan nodes detected');
      expect(error.code).toBe('ORPHAN_DETECTED');
      expect(error.policy).toBe('ZERO_ORPHAN_POLICY');
    });

    it('should include managed nodes in details', () => {
      const details = {
        managedNodes: [
          {
            nodeId: 'node-1',
            name: 'Node One',
            alternatives: [
              { actorId: 'actor-1', name: 'John' }
            ]
          }
        ]
      };
      const error = new OrphanDetectedError('Orphan detected', details);

      // PolicyBlockedError base class merges { policy, blocked } with provided details
      expect(error.details).toEqual({
        policy: 'ZERO_ORPHAN_POLICY',
        blocked: true,
        ...details
      });
    });
  });

  describe('BudgetExceededError', () => {
    it('should create budget error with default code', () => {
      const error = new BudgetExceededError('Budget limit exceeded');

      expect(error.message).toBe('Budget limit exceeded');
      expect(error.code).toBe('BUDGET_EXCEEDED');
      expect(error.policy).toBe('BUDGET_POLICY');
    });

    it('should include utilization details', () => {
      const details = {
        currentUtilization: '95%',
        projectedUtilization: '120%',
        excessAmount: 50000
      };
      const error = new BudgetExceededError('Budget exceeded', details);

      // PolicyBlockedError base class merges { policy, blocked } with provided details
      expect(error.details).toEqual({
        policy: 'BUDGET_POLICY',
        blocked: true,
        ...details
      });
    });
  });

  describe('CycleDetectedError', () => {
    it('should create cycle error with default code', () => {
      const error = new CycleDetectedError('Cycle detected in reports chain');

      expect(error.message).toBe('Cycle detected in reports chain');
      expect(error.code).toBe('CYCLE_DETECTED');
      expect(error.policy).toBe('CYCLE_DETECTION_POLICY');
    });

    it('should include cycle path in details', () => {
      const details = {
        cyclePath: ['pos-1', 'pos-2', 'pos-3', 'pos-1']
      };
      const error = new CycleDetectedError('Cycle found', details);

      // PolicyBlockedError base class merges { policy, blocked } with provided details
      expect(error.details).toEqual({
        policy: 'CYCLE_DETECTION_POLICY',
        blocked: true,
        ...details
      });
    });
  });

  // ============================================================================
  // Actor Status Error Tests
  // ============================================================================

  describe('ActorAlreadyTerminatedError', () => {
    it('should create error with actorId', () => {
      const error = new ActorAlreadyTerminatedError('actor-123');

      expect(error.message).toBe('Actor has already been terminated');
      expect(error.code).toBe('ACTOR_ALREADY_TERMINATED');
      expect(error.statusCode).toBe(409);
      expect(error.details).toEqual({ actorId: 'actor-123' });
    });
  });

  describe('PositionOccupiedError', () => {
    it('should create error with positionId', () => {
      const error = new PositionOccupiedError('pos-123');

      expect(error.message).toBe('Position is already occupied');
      expect(error.code).toBe('POSITION_OCCUPIED');
      expect(error.details).toEqual({
        positionId: 'pos-123',
        occupiedBy: undefined
      });
    });

    it('should include occupied by info when provided', () => {
      const occupiedBy = { actorId: 'actor-1', name: 'John' };
      const error = new PositionOccupiedError('pos-123', occupiedBy);

      expect(error.details).toEqual({
        positionId: 'pos-123',
        occupiedBy
      });
    });
  });

  describe('PositionVacantError', () => {
    it('should create error with positionId', () => {
      const error = new PositionVacantError('pos-123');

      expect(error.message).toBe('Position is vacant');
      expect(error.code).toBe('POSITION_VACANT');
      expect(error.details).toEqual({ positionId: 'pos-123' });
    });
  });

  // ============================================================================
  // Intent Error Tests
  // ============================================================================

  describe('IntentNotPendingError', () => {
    it('should create error with intentId and current status', () => {
      const error = new IntentNotPendingError('intent-123', 'APPROVED');

      expect(error.message).toBe('Intent intent-123 is not pending (current status: APPROVED)');
      expect(error.code).toBe('INTENT_NOT_PENDING');
      expect(error.details).toEqual({
        intentId: 'intent-123',
        status: 'APPROVED'
      });
    });
  });

  // ============================================================================
  // Event Store Error Tests
  // ============================================================================

  describe('EventStoreError', () => {
    it('should create error with message', () => {
      const error = new EventStoreError('Failed to append event');

      expect(error.message).toBe('Failed to append event');
      expect(error.code).toBe('EVENT_STORE_ERROR');
      expect(error.statusCode).toBe(500);
    });

    it('should include details when provided', () => {
      const error = new EventStoreError('Failed', { aggregateId: 'agg-1' });

      expect(error.details).toEqual({ aggregateId: 'agg-1' });
    });
  });

  describe('SnapshotError', () => {
    it('should create error with message', () => {
      const error = new SnapshotError('Failed to save snapshot');

      expect(error.message).toBe('Failed to save snapshot');
      expect(error.code).toBe('SNAPSHOT_ERROR');
      expect(error.statusCode).toBe(500);
    });

    it('should include details when provided', () => {
      const error = new SnapshotError('Failed', { aggregateId: 'agg-1' });

      expect(error.details).toEqual({ aggregateId: 'agg-1' });
    });
  });

  // ============================================================================
  // Error Factory Tests
  // ============================================================================

  describe('isBabataHRError', () => {
    it('should return true for BabataHRError instances', () => {
      const error = new BabataHRError('test', 'TEST');
      expect(isBabataHRError(error)).toBe(true);
    });

    it('should return true for NotFoundError', () => {
      const error = new NotFoundError('Actor', '123');
      expect(isBabataHRError(error)).toBe(true);
    });

    it('should return true for EventStoreError', () => {
      const error = new EventStoreError('test');
      expect(isBabataHRError(error)).toBe(true);
    });

    it('should return false for regular Error', () => {
      const error = new Error('regular error');
      expect(isBabataHRError(error)).toBe(false);
    });

    it('should return false for non-error values', () => {
      expect(isBabataHRError('string')).toBe(false);
      expect(isBabataHRError(null)).toBe(false);
      expect(isBabataHRError(undefined)).toBe(false);
      expect(isBabataHRError({})).toBe(false);
    });
  });

  describe('formatError', () => {
    it('should format BabataHRError correctly', () => {
      const error = new ValidationError('Invalid input', { field: 'email' });
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: { field: 'email' }
      });
    });

    it('should format NotFoundError with code and message', () => {
      const error = new NotFoundError('Position', 'pos-123');
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'POSITION_NOT_FOUND',
        message: 'Position not found: pos-123'
      });
    });

    it('should format regular Error as INTERNAL_ERROR', () => {
      const error = new Error('Something went wrong');
      const formatted = formatError(error);

      expect(formatted).toEqual({
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong'
      });
    });

    it('should format unknown error as UNKNOWN_ERROR', () => {
      const formatted = formatError('string error');

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });

    it('should handle null gracefully', () => {
      const formatted = formatError(null);

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });

    it('should handle undefined gracefully', () => {
      const formatted = formatError(undefined);

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });

    it('should handle objects without message gracefully', () => {
      const formatted = formatError({ code: 'ERR', something: 'else' });

      expect(formatted).toEqual({
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred'
      });
    });
  });

  // ============================================================================
  // Error Inheritance Tests
  // ============================================================================

  describe('Error Inheritance', () => {
    it('should have correct inheritance chain for NotFoundError', () => {
      const error = new NotFoundError('Actor', '123');

      expect(error).toBeInstanceOf(NotFoundError);
      expect(error).toBeInstanceOf(BabataHRError);
      expect(error).toBeInstanceOf(Error);
    });

    it('should have correct inheritance chain for ConflictError', () => {
      const error = new ConflictError('conflict', 'CONFLICT');

      expect(error).toBeInstanceOf(ConflictError);
      expect(error).toBeInstanceOf(BabataHRError);
      expect(error).toBeInstanceOf(Error);
    });

    it('should have correct inheritance chain for PolicyBlockedError', () => {
      const error = new PolicyBlockedError('blocked', 'POLICY');

      expect(error).toBeInstanceOf(PolicyBlockedError);
      expect(error).toBeInstanceOf(BabataHRError);
      expect(error).toBeInstanceOf(Error);
    });

    it('should have correct inheritance chain for ActorAlreadyTerminatedError', () => {
      const error = new ActorAlreadyTerminatedError('actor-1');

      expect(error).toBeInstanceOf(ActorAlreadyTerminatedError);
      expect(error).toBeInstanceOf(ConflictError);
      expect(error).toBeInstanceOf(BabataHRError);
      expect(error).toBeInstanceOf(Error);
    });
  });
});
