// Auth Router - BabataHR
// Authentication endpoints for JWT tokens

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ActorService } from '../../services/actor.service.js';
import { rbacService } from '../../services/rbac.service.js';
import { RoleName } from '@prisma/client';

interface LoginBody {
  email: string;
}

export async function authRouter(app: FastifyInstance): Promise<void> {
  const actorService = new ActorService(app.ctx.prisma);

  /**
   * POST /api/auth/login - Authenticate and get JWT token
   */
  app.post('/login', {
    schema: {
      tags: ['auth'],
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) => {
    const { email } = request.body;

    const actor = await actorService.getByEmail(email);
    if (!actor) {
      return reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid credentials'
        }
      });
    }

    // Get role and permissions from RBAC service
    const authData = await rbacService.getAuthData(actor.id);
    const role: RoleName = authData?.role || 'EMPLOYEE';
    const permissions: string[] = authData?.permissions || [];

    const payload = {
      id: actor.id,
      email: actor.email,
      name: actor.name,
      role,
      permissions
    };

    const token = app.jwt.sign(payload);

    return reply.send({
      data: {
        token,
        actor: {
          id: actor.id,
          email: actor.email,
          name: actor.name,
          status: actor.status,
          role,
          permissions
        }
      }
    });
  });

  /**
   * GET /api/auth/me - Get current user from JWT
   */
  app.get('/me', {
    schema: {
      tags: ['auth'],
      security: [{ bearerAuth: [] }]
    }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const user = request.user;
      const actor = await actorService.getByIdWithPosition(user.id);

      // Get fresh roles and permissions
      const authData = await rbacService.getAuthData(actor.id);

      return reply.send({
        data: {
          ...actor,
          role: authData?.role || 'EMPLOYEE',
          permissions: authData?.permissions || []
        }
      });
    } catch (err) {
      return reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token'
        }
      });
    }
  });
}
