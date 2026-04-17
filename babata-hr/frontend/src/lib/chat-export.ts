// Chat Export Utilities

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Export chat session as Markdown
 */
export function exportAsMarkdown(session: ChatSession): string {
  const lines: string[] = [
    `# ${session.title || 'Chat Export'}`,
    '',
    `**Date:** ${new Date(session.createdAt).toLocaleString()}`,
    `**Messages:** ${session.messages.length}`,
    '',
    '---',
    ''
  ];

  for (const message of session.messages) {
    const role = message.role === 'user' ? '**You**' : message.role === 'assistant' ? '**AI Assistant**' : '**System**';
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : '';
    lines.push(`${role} ${time ? `(${time})` : ''}`);
    lines.push('');
    lines.push(message.content);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Export chat session as plain text
 */
export function exportAsText(session: ChatSession): string {
  const lines: string[] = [
    `Chat Export: ${session.title || 'Untitled'}`,
    `Date: ${new Date(session.createdAt).toLocaleString()}`,
    '='.repeat(50),
    ''
  ];

  for (const message of session.messages) {
    const role = message.role === 'user' ? 'You' : message.role === 'assistant' ? 'AI' : 'System';
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : '';
    lines.push(`[${role}] ${time}`);
    lines.push(message.content);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Download a file
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export and download as Markdown
 */
export function downloadAsMarkdown(session: ChatSession): void {
  const content = exportAsMarkdown(session);
  const filename = `${session.title || 'chat-export'}-${new Date().toISOString().split('T')[0]}.md`;
  downloadFile(content, filename, 'text/markdown');
}

/**
 * Export and download as plain text
 */
export function downloadAsText(session: ChatSession): void {
  const content = exportAsText(session);
  const filename = `${session.title || 'chat-export'}-${new Date().toISOString().split('T')[0]}.txt`;
  downloadFile(content, filename, 'text/plain');
}
