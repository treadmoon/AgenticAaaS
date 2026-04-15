// Auth Router - BabataHR
// Authentication endpoints for JWT tokens

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ActorService } from '../../services/actor.service.js';

interface JwtPayload {
  id: string;
  email: string;
  name: string;
  role: string;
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
  }, async (request: FastifyRequest<{ Body: { email: string } }>, reply: FastifyReply) => {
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

    const payload: JwtPayload = {
      id: actor.id,
      email: actor.email,
      name: actor.name,
      role: 'USER'
    };

    const token = app.jwt.sign(payload);

    return reply.send({
      data: {
        token,
        actor: {
          id: actor.id,
          email: actor.email,
          name: actor.name,
          status: actor.status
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
      const user: JwtPayload = request.user;
      const actor = await actorService.getByIdWithPosition(user.id);

      return reply.send({ data: actor });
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
