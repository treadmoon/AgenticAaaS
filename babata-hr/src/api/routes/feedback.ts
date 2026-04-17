// Feedback Router - BabataHR
// API routes for AI chat feedback

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../middleware/auth.js';

interface Feedback {
  id: string;
  userId: string;
  messageId?: string;
  rating: number;
  comment?: string;
  createdAt: Date;
}

interface CreateFeedbackBody {
  messageId?: string;
  rating: number;
  comment?: string;
}

export async function feedbackRouter(app: FastifyInstance): Promise<void> {
  // POST /api/feedback - Submit feedback for AI response
  app.post('/', {
    schema: {
      tags: ['feedback'],
      body: {
        type: 'object',
        required: ['rating'],
        properties: {
          messageId: { type: 'string' },
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string', maxLength: 1000 }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: CreateFeedbackBody }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { messageId, rating, comment } = request.body;

    if (!(app as any).feedbacks) {
      (app as any).feedbacks = [];
    }

    const feedback: Feedback = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      userId,
      messageId,
      rating,
      comment,
      createdAt: new Date()
    };

    (app as any).feedbacks.push(feedback);

    // Log feedback for monitoring
    app.log.info(`Feedback received: rating=${rating}, userId=${userId}, messageId=${messageId}`);

    return reply.status(201).send({ data: feedback });
  });

  // GET /api/feedback - Get feedback history for current user
  app.get('/', {
    schema: {
      tags: ['feedback'],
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

    const feedbacks = (app as any).feedbacks?.filter((f: Feedback) => f.userId === userId) || [];
    feedbacks.sort((a: Feedback, b: Feedback) => b.createdAt.getTime() - a.createdAt.getTime());

    const paginated = feedbacks.slice(offset, offset + limit);

    return reply.send({
      data: paginated,
      meta: {
        total: feedbacks.length,
        limit,
        offset
      }
    });
  });

  // GET /api/feedback/stats - Get feedback statistics (for admins)
  app.get('/stats', {
    schema: { tags: ['feedback'] }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);

    const feedbacks = (app as any).feedbacks || [];

    if (feedbacks.length === 0) {
      return reply.send({
        data: {
          total: 0,
          averageRating: 0,
          ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
        }
      });
    }

    const total = feedbacks.length;
    const sum = feedbacks.reduce((acc: number, f: Feedback) => acc + f.rating, 0);
    const averageRating = sum / total;

    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    feedbacks.forEach((f: Feedback) => {
      ratingDistribution[f.rating as keyof typeof ratingDistribution]++;
    });

    return reply.send({
      data: {
        total,
        averageRating: Math.round(averageRating * 100) / 100,
        ratingDistribution
      }
    });
  });
}
