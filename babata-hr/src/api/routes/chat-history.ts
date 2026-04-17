// Chat History Router - BabataHR
// API routes for chat session history persistence

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../middleware/auth.js';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

interface ChatSession {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

interface CreateSessionBody {
  title: string;
  messages: ChatMessage[];
}

interface UpdateSessionBody {
  title?: string;
  messages?: ChatMessage[];
}

export async function chatHistoryRouter(app: FastifyInstance): Promise<void> {
  // GET /api/chat-history - Get all sessions for current user
  app.get('/', {
    schema: {
      tags: ['chat-history'],
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          offset: { type: 'integer', minimum: 0, default: 0 }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { limit?: number; offset?: number } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { limit = 20, offset = 0 } = request.query;

    // Get from in-memory store (would be database in production)
    const sessions = (app as any).chatSessions?.filter((s: ChatSession) => s.userId === userId) || [];
    const sortedSessions = sessions
      .sort((a: ChatSession, b: ChatSession) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(offset, offset + limit);

    return reply.send({
      data: sortedSessions,
      meta: {
        total: sessions.length,
        limit,
        offset
      }
    });
  });

  // GET /api/chat-history/:sessionId - Get specific session
  app.get('/:sessionId', {
    schema: {
      tags: ['chat-history'],
      params: {
        type: 'object',
        required: ['sessionId'],
        properties: {
          sessionId: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { sessionId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { sessionId } = request.params;

    const sessions = (app as any).chatSessions || [];
    const session = sessions.find((s: ChatSession) => s.id === sessionId && s.userId === userId);

    if (!session) {
      return reply.status(404).send({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found'
        }
      });
    }

    return reply.send({ data: session });
  });

  // POST /api/chat-history - Create new session
  app.post('/', {
    schema: {
      tags: ['chat-history'],
      body: {
        type: 'object',
        required: ['title', 'messages'],
        properties: {
          title: { type: 'string', maxLength: 100 },
          messages: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'content'],
              properties: {
                role: { type: 'string', enum: ['user', 'assistant', 'system'] },
                content: { type: 'string' },
                timestamp: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: CreateSessionBody }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { title, messages } = request.body;

    if (!(app as any).chatSessions) {
      (app as any).chatSessions = [];
    }

    const session: ChatSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      userId,
      title,
      messages,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    (app as any).chatSessions.push(session);

    return reply.status(201).send({ data: session });
  });

  // PATCH /api/chat-history/:sessionId - Update session (add messages)
  app.patch('/:sessionId', {
    schema: {
      tags: ['chat-history'],
      params: {
        type: 'object',
        required: ['sessionId'],
        properties: {
          sessionId: { type: 'string' }
        }
      },
      body: {
        type: 'object',
        properties: {
          title: { type: 'string', maxLength: 100 },
          messages: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'content'],
              properties: {
                role: { type: 'string', enum: ['user', 'assistant', 'system'] },
                content: { type: 'string' },
                timestamp: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { sessionId: string }; Body: UpdateSessionBody }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { sessionId } = request.params;
    const { title, messages } = request.body;

    const sessions = (app as any).chatSessions || [];
    const sessionIndex = sessions.findIndex((s: ChatSession) => s.id === sessionId && s.userId === userId);

    if (sessionIndex === -1) {
      return reply.status(404).send({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found'
        }
      });
    }

    const session = sessions[sessionIndex];
    if (title) session.title = title;
    if (messages) session.messages = messages;
    session.updatedAt = new Date();

    sessions[sessionIndex] = session;

    return reply.send({ data: session });
  });

  // DELETE /api/chat-history/:sessionId - Delete session
  app.delete('/:sessionId', {
    schema: {
      tags: ['chat-history'],
      params: {
        type: 'object',
        required: ['sessionId'],
        properties: {
          sessionId: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { sessionId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { sessionId } = request.params;

    const sessions = (app as any).chatSessions || [];
    const sessionIndex = sessions.findIndex((s: ChatSession) => s.id === sessionId && s.userId === userId);

    if (sessionIndex === -1) {
      return reply.status(404).send({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found'
        }
      });
    }

    sessions.splice(sessionIndex, 1);

    return reply.status(204).send();
  });
}
