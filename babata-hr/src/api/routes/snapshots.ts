// Snapshots Router - BabataHR
// REST API routes for time-travel/snapshot queries

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { SnapshotService } from '../../services/snapshot.service.js';
import { EventService } from '../../services/event.service.js';
export async function snapshotsRouter(app: FastifyInstance): Promise<void> {
  const snapshotService = new SnapshotService(app.ctx.prisma);
  const eventService = new EventService(app.ctx.prisma);

  app.get('/actor/:actorId', {
    schema: {
      tags: ['snapshots'],
      params: {
        type: 'object',
        required: ['actorId'],
        properties: {
          actorId: { type: 'string', format: 'uuid' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          asOf: { type: 'string', format: 'date-time' },
          from: { type: 'string', format: 'date-time' },
          to: { type: 'string', format: 'date-time' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { actorId: string }; Querystring: { asOf?: string; from?: string; to?: string } }>, reply: FastifyReply) => {
    const { actorId } = request.params;
    const { asOf, from, to } = request.query;

    if (asOf) {
      const asOfDate = new Date(asOf);
      const result = await snapshotService.getActorStateAt(actorId, asOfDate);

      return reply.send({
        data: {
          state: result.state,
          snapshot: result.snapshot ? {
            id: result.snapshot.id,
            version: result.snapshot.version,
            createdAt: result.snapshot.createdAt,
            validUntil: result.snapshot.validUntil
          } : null,
          events: result.events,
          reconstructedAt: result.reconstructedAt
        }
      });
    }

    const history = await eventService.getActorHistory(actorId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined
    });

    return reply.send({ data: { actorId, events: history } });
  });

  app.get('/position/:positionId', {
    schema: {
      tags: ['snapshots'],
      params: {
        type: 'object',
        required: ['positionId'],
        properties: {
          positionId: { type: 'string', format: 'uuid' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          from: { type: 'string', format: 'date-time' },
          to: { type: 'string', format: 'date-time' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { positionId: string }; Querystring: { from?: string; to?: string } }>, reply: FastifyReply) => {
    const { positionId } = request.params;
    const { from, to } = request.query;

    const history = await eventService.getPositionHistory(positionId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined
    });

    return reply.send({ data: { positionId, events: history } });
  });

  app.get('/:aggregateType/:aggregateId', {
    schema: {
      tags: ['snapshots'],
      params: {
        type: 'object',
        required: ['aggregateType', 'aggregateId'],
        properties: {
          aggregateType: { type: 'string' },
          aggregateId: { type: 'string' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          asOf: { type: 'string', format: 'date-time' },
          limit: { type: 'integer', minimum: 1, maximum: 100 }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { aggregateType: string; aggregateId: string }; Querystring: { asOf?: string; limit?: number } }>, reply: FastifyReply) => {
    const { aggregateType, aggregateId } = request.params;
    const { asOf, limit } = request.query;

    if (aggregateType === 'Actor' && asOf) {
      const result = await snapshotService.getActorStateAt(aggregateId, new Date(asOf));
      return reply.send({ data: result });
    }

    if (asOf) {
      const snapshot = await snapshotService.getLatestSnapshot(aggregateId, aggregateType);
      return reply.send({
        data: {
          snapshot: snapshot ? {
            id: snapshot.id,
            aggregateId: snapshot.aggregateId,
            aggregateType: snapshot.aggregateType,
            version: snapshot.version,
            createdAt: snapshot.createdAt,
            validUntil: snapshot.validUntil
          } : null
        }
      });
    }

    const history = await snapshotService.getSnapshotHistory(aggregateId, aggregateType, { limit });
    return reply.send({ data: history });
  });

  app.post('/cleanup', {
    schema: { tags: ['snapshots'] }
  }, async (_request: FastifyRequest, reply: FastifyReply) => {
    const count = await snapshotService.cleanupExpired();

    return reply.send({
      data: {
        deletedCount: count
      }
    });
  });
}
