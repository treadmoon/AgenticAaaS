// Error Middleware Unit Tests - BabataHR
// Test centralized error handling middleware

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { errorHandler } from '../../../../src/api/middleware/error.js';
import { BabataHRError, NotFoundError, ConflictError, ValidationError, PolicyBlockedError } from '../../../../src/lib/errors.js';
import type { FastifyRequest, FastifyReply } from 'fastify';

// Mock request and reply
function createMockRequest(logError: ReturnType<typeof vi.fn> = vi.fn()) {
  return {
    log: { error: logError }
  } as unknown as FastifyRequest;
}

function createMockReply(statusCode: number = 200) {
  const reply = {
    statusCode,
    sent: false,
    sentBody: null as unknown,
    status: vi.fn().mockReturnThis(),
    send: vi.fn().mockImplementation((body) => {
      reply.sent = true;
      reply.sentBody = body;
      return reply;
    })
  };
  return reply as unknown as FastifyReply & { sent: boolean; sentBody: unknown };
}

describe('errorHandler', () => {
  let mockRequest: ReturnType<typeof createMockRequest>;
  let logError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    logError = vi.fn();
    mockRequest = createMockRequest(logError);
  });

  describe('BabataHRError handling', () => {
    it('should handle BabataHRError with correct status and body', async () => {
      const error = new BabataHRError('Resource not found', 'RESOURCE_NOT_FOUND', 404, { resourceId: '123' });
      const reply = createMockReply(404);

      await errorHandler(error, mockRequest, reply);

      expect(logError).toHaveBeenCalledWith(error);
      expect(reply.status).toHaveBeenCalledWith(404);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found',
          details: { resourceId: '123' }
        }
      });
    });

    it('should handle NotFoundError correctly', async () => {
      const error = new NotFoundError('Actor', '550e8400-e29b-41d4-a716-446655440000');
      const reply = createMockReply(404);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(404);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'ACTOR_NOT_FOUND',
          message: 'Actor not found: 550e8400-e29b-41d4-a716-446655440000',
          details: undefined
        }
      });
    });

    it('should handle ConflictError correctly', async () => {
      const error = new ConflictError('Already exists', 'ALREADY_EXISTS', { existingId: '123' });
      const reply = createMockReply(409);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(409);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'ALREADY_EXISTS',
          message: 'Already exists',
          details: { existingId: '123' }
        }
      });
    });

    it('should handle PolicyBlockedError correctly', async () => {
      const error = new PolicyBlockedError('Policy blocked this action', 'BUDGET_POLICY', true, { budgetUsed: 100 });
      const reply = createMockReply(409);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(409);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'POLICY_BLOCKED',
          message: 'Policy blocked this action',
          details: { policy: 'BUDGET_POLICY', blocked: true, budgetUsed: 100 }
        }
      });
    });

    it('should handle ValidationError correctly', async () => {
      const error = new ValidationError('Invalid input', { field: 'email', reason: 'invalid format' });
      const reply = createMockReply(400);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(400);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          details: { field: 'email', reason: 'invalid format' }
        }
      });
    });
  });

  describe('Fastify ValidationError handling', () => {
    it('should handle Fastify validation errors with 400 status', async () => {
      const error = new Error('Validation failed') as any;
      error.name = 'ValidationError';
      error.validation = [{ field: 'name', message: 'required' }];
      const reply = createMockReply(400);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(400);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: [{ field: 'name', message: 'required' }]
        }
      });
    });

    it('should handle Fastify validation errors without validation details', async () => {
      const error = new Error('Validation failed') as any;
      error.name = 'ValidationError';
      error.validation = undefined;
      const reply = createMockReply(400);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(400);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: undefined
        }
      });
    });
  });

  describe('Generic Error handling', () => {
    it('should handle generic Error with 500 status in non-production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const error = new Error('Something went wrong');
      const reply = createMockReply(500);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(500);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Something went wrong'
        }
      });

      process.env.NODE_ENV = originalEnv;
    });

    it('should hide error message in production mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const error = new Error('Sensitive error details');
      const reply = createMockReply(500);

      await errorHandler(error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(500);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Unknown error handling', () => {
    it('should handle non-Error objects with unknown error format', async () => {
      const error = 'string error' as unknown;
      const reply = createMockReply(500);

      await errorHandler(error as Error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(500);
      expect(reply.send).toHaveBeenCalledWith({
        error: {
          code: 'UNKNOWN_ERROR',
          message: 'An unknown error occurred'
        }
      });
    });

    it('should handle objects without message property', async () => {
      const error = { code: 'some code' } as unknown;
      const reply = createMockReply(500);

      await errorHandler(error as Error, mockRequest, reply);

      expect(reply.status).toHaveBeenCalledWith(500);
    });
  });

  describe('error logging', () => {
    it('should log all errors regardless of type', async () => {
      const error = new BabataHRError('Test error', 'TEST_ERROR', 400);
      const reply = createMockReply(400);

      await errorHandler(error, mockRequest, reply);

      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(error);
    });
  });
});
