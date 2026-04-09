// Custom Error Classes for BabataHR

export class BabataHRError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'BabataHRError';
    Error.captureStackTrace(this, this.constructor);
  }
}

// ============================================================================
// Entity Errors (4xx)
// ============================================================================

export class NotFoundError extends BabataHRError {
  constructor(entity: string, id: string) {
    super(`${entity} not found: ${id}`, `${entity.toUpperCase()}_NOT_FOUND`, 404);
  }
}

export class ConflictError extends BabataHRError {
  constructor(message: string, code: string, details?: Record<string, unknown>) {
    super(message, code, 409, details);
  }
}

export class ValidationError extends BabataHRError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, details);
  }
}

// ============================================================================
// Policy Errors (4xx)
// ============================================================================

export class PolicyBlockedError extends BabataHRError {
  constructor(
    message: string,
    public policy: string,
    public blocked: boolean = true,
    details?: Record<string, unknown>
  ) {
    super(message, 'POLICY_BLOCKED', 409, { policy, blocked, ...details });
  }
}

export class OrphanDetectedError extends PolicyBlockedError {
  constructor(
    message: string,
    details?: {
      managedNodes?: Array<{
        nodeId: string;
        name: string;
        alternatives?: Array<{ actorId: string; name: string }>;
      }>;
    }
  ) {
    super(message, 'ZERO_ORPHAN_POLICY', true, details);
    this.code = 'ORPHAN_DETECTED';
  }
}

export class BudgetExceededError extends PolicyBlockedError {
  constructor(
    message: string,
    details?: {
      currentUtilization?: string;
      projectedUtilization?: string;
      excessAmount?: number;
    }
  ) {
    super(message, 'BUDGET_POLICY', true, details);
    this.code = 'BUDGET_EXCEEDED';
  }
}

export class CycleDetectedError extends PolicyBlockedError {
  constructor(
    message: string,
    details?: {
      cyclePath?: string[];
    }
  ) {
    super(message, 'CYCLE_DETECTION_POLICY', true, details);
    this.code = 'CYCLE_DETECTED';
  }
}

// ============================================================================
// Actor Status Errors
// ============================================================================

export class ActorAlreadyTerminatedError extends ConflictError {
  constructor(actorId: string) {
    super('Actor has already been terminated', 'ACTOR_ALREADY_TERMINATED', { actorId });
    this.statusCode = 409;
  }
}

export class PositionOccupiedError extends ConflictError {
  constructor(positionId: string, occupiedBy?: { actorId: string; name: string }) {
    super('Position is already occupied', 'POSITION_OCCUPIED', { positionId, occupiedBy });
  }
}

export class PositionVacantError extends ConflictError {
  constructor(positionId: string) {
    super('Position is vacant', 'POSITION_VACANT', { positionId });
  }
}

// ============================================================================
// Intent Errors
// ============================================================================

export class IntentNotPendingError extends ConflictError {
  constructor(intentId: string, status: string) {
    super(`Intent ${intentId} is not pending (current status: ${status})`, 'INTENT_NOT_PENDING', {
      intentId,
      status
    });
  }
}

// ============================================================================
// Event Store Errors
// ============================================================================

export class EventStoreError extends BabataHRError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'EVENT_STORE_ERROR', 500, details);
  }
}

export class SnapshotError extends BabataHRError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'SNAPSHOT_ERROR', 500, details);
  }
}

// ============================================================================
// Error Factory
// ============================================================================

export function isBabataHRError(error: unknown): error is BabataHRError {
  return error instanceof BabataHRError;
}

export function formatError(error: unknown): {
  code: string;
  message: string;
  details?: Record<string, unknown>;
} {
  if (isBabataHRError(error)) {
    return {
      code: error.code,
      message: error.message,
      details: error.details
    };
  }

  if (error instanceof Error) {
    return {
      code: 'INTERNAL_ERROR',
      message: error.message
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'An unknown error occurred'
  };
}
