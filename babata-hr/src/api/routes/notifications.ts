// Notifications Router - BabataHR
// API routes for user notifications

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../middleware/auth.js';

interface Notification {
  id: string;
  userId: string;
  type: 'info' | 'warning' | 'action_required';
  title: string;
  message: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: Date;
}

export async function notificationsRouter(app: FastifyInstance): Promise<void> {
  // GET /api/notifications - Get all notifications for current user
  app.get('/', {
    schema: {
      tags: ['notifications'],
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          offset: { type: 'integer', minimum: 0, default: 0 },
          isRead: { type: 'boolean' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { limit?: number; offset?: number; isRead?: boolean } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { limit = 20, offset = 0, isRead } = request.query;

    // Get notifications from in-memory store
    let notifications = (app as any).notifications?.filter((n: Notification) => n.userId === userId) || [];

    // Filter by read status if specified
    if (isRead !== undefined) {
      notifications = notifications.filter((n: Notification) => n.isRead === isRead);
    }

    // Sort by createdAt descending
    notifications.sort((a: Notification, b: Notification) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = notifications.length;
    const paginated = notifications.slice(offset, offset + limit);

    return reply.send({
      data: paginated,
      meta: { total, limit, offset }
    });
  });

  // GET /api/notifications/unread-count - Get unread notification count
  app.get('/unread-count', {
    schema: { tags: ['notifications'] }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;

    const notifications = (app as any).notifications?.filter((n: Notification) => n.userId === userId && !n.isRead) || [];

    return reply.send({ data: { count: notifications.length } });
  });

  // POST /api/notifications/:notificationId/read - Mark notification as read
  app.post('/:notificationId/read', {
    schema: {
      tags: ['notifications'],
      params: {
        type: 'object',
        required: ['notificationId'],
        properties: {
          notificationId: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { notificationId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { notificationId } = request.params;

    const notifications = (app as any).notifications || [];
    const notification = notifications.find((n: Notification) => n.id === notificationId && n.userId === userId);

    if (!notification) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Notification not found' }
      });
    }

    notification.isRead = true;

    return reply.send({ data: notification });
  });

  // POST /api/notifications/read-all - Mark all notifications as read
  app.post('/read-all', {
    schema: { tags: ['notifications'] }
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;

    const notifications = (app as any).notifications || [];
    notifications.forEach((n: Notification) => {
      if (n.userId === userId) {
        n.isRead = true;
      }
    });

    return reply.send({ data: { success: true } });
  });

  // DELETE /api/notifications/:notificationId - Delete a notification
  app.delete('/:notificationId', {
    schema: {
      tags: ['notifications'],
      params: {
        type: 'object',
        required: ['notificationId'],
        properties: {
          notificationId: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Params: { notificationId: string } }>, reply: FastifyReply) => {
    await authenticate(request, reply);
    const userId = (request.user as { id: string }).id;
    const { notificationId } = request.params;

    const notifications = (app as any).notifications || [];
    const index = notifications.findIndex((n: Notification) => n.id === notificationId && n.userId === userId);

    if (index === -1) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Notification not found' }
      });
    }

    notifications.splice(index, 1);

    return reply.status(204).send();
  });

  // Helper function to create notifications (used by other services)
  app.decorate('createNotification', (userId: string, type: Notification['type'], title: string, message: string, actionUrl?: string) => {
    if (!(app as any).notifications) {
      (app as any).notifications = [];
    }

    const notification: Notification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      userId,
      type,
      title,
      message,
      isRead: false,
      actionUrl,
      createdAt: new Date()
    };

    (app as any).notifications.push(notification);
    return notification;
  });
}
