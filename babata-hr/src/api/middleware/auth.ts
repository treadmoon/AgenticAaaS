// Auth Middleware - BabataHR
// JWT Authentication guard for protected routes

import { FastifyRequest, FastifyReply } from 'fastify';
import { RoleName } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: RoleName;
  permissions: string[];
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.status(401).send({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token'
      }
    });
  }
}

export function getUser(request: FastifyRequest): AuthenticatedUser {
  return request.user as unknown as AuthenticatedUser;
}

// Require specific permission(s)
export function requirePermission(permission: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const user = getUser(request);

    // ADMIN has all permissions
    if (user.role === 'ADMIN') return;

    if (!user.permissions.includes(permission)) {
      return reply.status(403).send({
        error: {
          code: 'FORBIDDEN',
          message: `Permission '${permission}' required`
        }
      });
    }
  };
}

// Require specific role(s)
export function requireRole(...roles: RoleName[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const user = getUser(request);

    if (!roles.includes(user.role)) {
      return reply.status(403).send({
        error: {
          code: 'FORBIDDEN',
          message: `Role '${user.role}' not authorized for this action`
        }
      });
    }
  };
}

// Require authentication only (convenience wrapper)
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  await authenticate(request, reply);
}
