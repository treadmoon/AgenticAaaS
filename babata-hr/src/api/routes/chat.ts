// Chat Router - BabataHR
// AI-powered chat endpoint for conversational HR/IT support

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { openai } from '@ai-sdk/openai';
import { streamText, ModelMessage } from 'ai';
import { authenticate } from '../middleware/auth.js';
import { ActorService } from '../../services/actor.service.js';

interface ChatRequest {
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }>;
}

export async function chatRouter(app: FastifyInstance): Promise<void> {
  const actorService = new ActorService(app.ctx.prisma);

  // POST /api/chat - Send a message and get AI response (streaming)
  app.post('/', {
    schema: {
      tags: ['chat'],
      body: {
        type: 'object',
        required: ['messages'],
        properties: {
          messages: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'content'],
              properties: {
                role: { type: 'string', enum: ['user', 'assistant', 'system'] },
                content: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: ChatRequest }>, reply: FastifyReply) => {
    // Authenticate but allow optional auth for now
    let userId: string | null = null;
    try {
      await authenticate(request, reply);
      userId = (request.user as { id: string })?.id;
    } catch {
      // Allow unauthenticated requests for now
    }

    const { messages } = request.body;

    // Get user context if authenticated
    let userContext = '';
    if (userId) {
      try {
        const actor = await actorService.getByIdWithPosition(userId);
        userContext = `
Current user: ${actor.name} (${actor.email})
Role: ${actor.currentPosition?.title ?? 'No position assigned'}
Department: ${actor.currentPosition?.nodeName ?? 'Unknown'}
Status: ${actor.status}
`;
      } catch {
        userContext = 'User information unavailable.';
      }
    }

    // Build system prompt with user context
    const systemPrompt = `You are an AI HR & IT Secretary assistant for BabataHR, an intelligent organization management system.

Your role is to help employees with:
- HR inquiries (leave requests, attendance, payroll, benefits, policies)
- IT support (password resets, software access, technical issues)
- Organization questions (who's who, reporting structure, team info)
- Intent/change requests (submit requests for org changes)

${userContext ? `Current user context:\n${userContext}` : 'No user context available (user not authenticated).'}

Guidelines:
1. Be helpful, concise, and professional
2. For leave/attendance queries, provide accurate information based on available data
3. For policy questions, reference general HR best practices
4. When users want to submit requests, guide them through the process
5. Offer to execute actions when appropriate (with confirmation)

Keep responses friendly and actionable.`;

    // Convert messages to ModelMessage format
    const modelMessages: ModelMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
    ];

    // Check if OpenAI API key is configured
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return reply.status(503).send({
        error: {
          code: 'AI_NOT_CONFIGURED',
          message: 'AI service is not configured. Please set OPENAI_API_KEY environment variable.'
        }
      });
    }

    // Stream the response
    const result = streamText({
      model: openai('gpt-4o-mini'),
      messages: modelMessages,
      temperature: 0.7
    });

    // Send as streaming response
    reply.header('Content-Type', 'text/plain; charset=utf-8');
    reply.header('Transfer-Encoding', 'chunked');

    // Create a readable stream from the AI response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const delta of result.fullStream) {
            if (delta.type === 'text-delta') {
              controller.enqueue(encoder.encode(delta.text));
            }
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      }
    });

    return reply.send(stream);
  });

  // GET /api/chat/tools - Get available tools/actions
  app.get('/tools', {
    schema: {
      tags: ['chat'],
      querystring: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: ['hr', 'it', 'org'] }
        }
      }
    }
  }, async (request: FastifyRequest<{ Querystring: { category?: 'hr' | 'it' | 'org' } }>, reply: FastifyReply) => {
    const { category } = request.query;

    const tools = [
      // HR Tools
      { id: 'leave-request', name: 'Request Leave', category: 'hr', description: 'Submit a leave/vacation request' },
      { id: 'attendance-query', name: 'Check Attendance', category: 'hr', description: 'View your attendance records' },
      { id: 'payroll-query', name: 'Payroll Inquiry', category: 'hr', description: 'Ask about your salary or payslip' },
      { id: 'benefits-info', name: 'Benefits Information', category: 'hr', description: 'Learn about your benefits' },
      { id: 'policy-query', name: 'Policy Question', category: 'hr', description: 'Ask about company policies' },

      // IT Tools
      { id: 'password-reset', name: 'Reset Password', category: 'it', description: 'Request a password reset' },
      { id: 'software-access', name: 'Request Software Access', category: 'it', description: 'Request access to software tools' },
      { id: 'it-support', name: 'IT Support Ticket', category: 'it', description: 'Create an IT support ticket' },

      // Org Tools
      { id: 'org-chart', name: 'Organization Chart', category: 'org', description: 'View the organization structure' },
      { id: 'who-is', name: 'Who Is Query', category: 'org', description: 'Find information about a colleague' },
      { id: 'team-info', name: 'Team Information', category: 'org', description: 'Get information about your team' }
    ];

    const filtered = category ? tools.filter(t => t.category === category) : tools;

    return reply.send({ data: filtered });
  });
}
