// Error Handler Middleware - BabataHR
// Centralized error handling for Fastify

import { FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { BabataHRError, formatError, isBabataHRError } from '../../lib/errors.js';

export async function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  request.log.error(error);

  if (isBabataHRError(error)) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
        details: error.details
      }
    });
  }

  if (error.name === 'ValidationError' && 'validation' in error) {
    return reply.status(400).send({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: (error as FastifyError & { validation?: unknown }).validation
      }
    });
  }

  const formatted = formatError(error);

  return reply.status(500).send({
    error: {
      code: formatted.code,
      message: process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : formatted.message
    }
  });
}
