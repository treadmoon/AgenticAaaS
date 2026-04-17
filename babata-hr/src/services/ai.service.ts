// AI Service - BabataHR
// Abstracted AI provider for conversational HR/IT support

import { openai } from '@ai-sdk/openai';
import { streamText, ModelMessage } from 'ai';

interface UserContext {
  id: string;
  name: string;
  email: string;
  position?: string;
  department?: string;
  status: string;
}

interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: 'hr' | 'it' | 'org';
}

interface ChatOptions {
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  userContext?: UserContext;
  tools?: ToolDefinition[];
  temperature?: number;
}

const DEFAULT_TOOLS: ToolDefinition[] = [
  { id: 'leave-request', name: 'Request Leave', description: 'Submit a leave/vacation request', category: 'hr' },
  { id: 'attendance-query', name: 'Check Attendance', description: 'View your attendance records', category: 'hr' },
  { id: 'payroll-query', name: 'Payroll Inquiry', description: 'Ask about your salary or payslip', category: 'hr' },
  { id: 'benefits-info', name: 'Benefits Information', description: 'Learn about your benefits', category: 'hr' },
  { id: 'policy-query', name: 'Policy Question', description: 'Ask about company policies', category: 'hr' },
  { id: 'password-reset', name: 'Reset Password', description: 'Request a password reset', category: 'it' },
  { id: 'software-access', name: 'Request Software Access', description: 'Request access to software tools', category: 'it' },
  { id: 'it-support', name: 'IT Support Ticket', description: 'Create an IT support ticket', category: 'it' },
  { id: 'org-chart', name: 'Organization Chart', description: 'View the organization structure', category: 'org' },
  { id: 'who-is', name: 'Who Is Query', description: 'Find information about a colleague', category: 'org' },
  { id: 'team-info', name: 'Team Information', description: 'Get information about your team', category: 'org' },
];

export class AIService {
  private model: ReturnType<typeof openai>;

  constructor(modelName: string = 'gpt-4o-mini') {
    this.model = openai(modelName);
  }

  /**
   * Build system prompt with user context
   */
  buildSystemPrompt(userContext?: UserContext, tools?: ToolDefinition[]): string {
    const availableTools = tools || DEFAULT_TOOLS;

    const toolList = availableTools
      .map(t => `- ${t.name} (${t.category}): ${t.description}`)
      .join('\n');

    let contextStr = '';
    if (userContext) {
      contextStr = `
Current user context:
- Name: ${userContext.name}
- Email: ${userContext.email}
- Position: ${userContext.position || 'Not assigned'}
- Department: ${userContext.department || 'Unknown'}
- Status: ${userContext.status}
`;
    }

    return `You are an AI HR & IT Secretary assistant for BabataHR, an intelligent organization management system.

Your role is to help employees with:
- HR inquiries (leave requests, attendance, payroll, benefits, policies)
- IT support (password resets, software access, technical issues)
- Organization questions (who's who, reporting structure, team info)
- Intent/change requests (submit requests for org changes)

${contextStr}

Available tools you can suggest:
${toolList}

Guidelines:
1. Be helpful, concise, and professional
2. For leave/attendance queries, provide accurate information based on available data
3. For policy questions, reference general HR best practices
4. When users want to submit requests, guide them through the process
5. Offer to execute actions when appropriate (with confirmation)
6. Suggest relevant tools when users mention specific needs

When a user mentions something related to a tool, suggest the appropriate tool card.
For example:
- "I want to take a vacation" → suggest "Request Leave" tool
- "I forgot my password" → suggest "Reset Password" tool
- "Who is the head of engineering?" → suggest "Who Is Query" tool

Keep responses friendly and actionable. Use markdown formatting when appropriate.`;
  }

  /**
   * Detect if a message might indicate intent to use a tool
   */
  detectToolIntent(message: string): string[] {
    const lowerMessage = message.toLowerCase();
    const detectedTools: string[] = [];

    // Leave-related keywords
    if (/\b(leave|vacation|holiday|time off|休假|请假)\b/.test(lowerMessage)) {
      detectedTools.push('leave-request');
    }

    // Attendance-related keywords
    if (/\b(attendance|check in|check out|考勤|打卡)\b/.test(lowerMessage)) {
      detectedTools.push('attendance-query');
    }

    // Payroll-related keywords
    if (/\b(payroll|salary|payslip|wage|工资|薪资)\b/.test(lowerMessage)) {
      detectedTools.push('payroll-query');
    }

    // IT/Password keywords
    if (/\b(password|forgot|reset|login|登录|密码)\b/.test(lowerMessage)) {
      detectedTools.push('password-reset');
    }

    // IT support keywords
    if (/\b(it support|technical|software|电脑，软件)\b/.test(lowerMessage)) {
      detectedTools.push('it-support');
      detectedTools.push('software-access');
    }

    // Organization/who-is keywords
    if (/\b(who is|who's|where is|组织架构|谁)\b/.test(lowerMessage)) {
      detectedTools.push('who-is');
      detectedTools.push('org-chart');
    }

    // Team keywords
    if (/\b(team|my team|department|团队|部门)\b/.test(lowerMessage)) {
      detectedTools.push('team-info');
    }

    // Policy keywords
    if (/\b(policy|policies|规则|制度)\b/.test(lowerMessage)) {
      detectedTools.push('policy-query');
    }

    return [...new Set(detectedTools)]; // Remove duplicates
  }

  /**
   * Stream chat response
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async streamChat({ messages, userContext, tools, temperature = 0.7 }: ChatOptions): Promise<any> {
    const systemPrompt = this.buildSystemPrompt(userContext, tools);

    const allMessages: ModelMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
    ];

    return streamText({
      model: this.model,
      messages: allMessages,
      temperature
    });
  }

  /**
   * Generate a response (non-streaming) using streamText
   */
  async generateResponse({ messages, userContext, tools, temperature = 0.7 }: ChatOptions) {
    const systemPrompt = this.buildSystemPrompt(userContext, tools);

    const allMessages: ModelMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
    ];

    const result = streamText({
      model: this.model,
      messages: allMessages,
      temperature
    });

    // Collect all text from the stream
    let fullText = '';
    for await (const delta of result.fullStream) {
      if (delta.type === 'text-delta') {
        fullText += delta.text;
      }
    }

    return fullText;
  }
}

// Singleton instance
let aiServiceInstance: AIService | null = null;

export function getAIService(): AIService {
  if (!aiServiceInstance) {
    aiServiceInstance = new AIService();
  }
  return aiServiceInstance;
}
