import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ChatMessage } from './chat/ChatMessage';
import { ChatInput } from './chat/ChatInput';
import { api, ChatTool } from '../lib/api';
import { Bot, User, Trash2, CheckCircle2, Globe, LogOut, Settings, UserCircle } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

interface HomeContentProps {
  user: {
    id: string;
    name: string;
    email: string;
    role?: string;
  } | null;
}

type UserRole = 'employee' | 'manager' | 'admin';

interface ShortcutItem {
  emoji: string;
  text: string;
  shortLabel: string;
  color: string;
}

const ROLE_SHORTCUTS: Record<UserRole, ShortcutItem[]> = {
  employee: [
    { emoji: '🏖️', text: 'I want to request leave', shortLabel: 'Leave', color: 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100' },
    { emoji: '📊', text: 'Check my leave balance', shortLabel: 'Balance', color: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' },
    { emoji: '📋', text: 'View my requests', shortLabel: 'Requests', color: 'bg-amber-50 text-amber-600 hover:bg-amber-100' },
    { emoji: '⏰', text: 'Check my attendance', shortLabel: 'Attendance', color: 'bg-sky-50 text-sky-600 hover:bg-sky-100' },
    { emoji: '💰', text: 'Check my salary details', shortLabel: 'Salary', color: 'bg-rose-50 text-rose-600 hover:bg-rose-100' },
    { emoji: '🔑', text: 'Reset my password', shortLabel: 'Password', color: 'bg-purple-50 text-purple-600 hover:bg-purple-100' },
    { emoji: '💻', text: 'VPN not working', shortLabel: 'VPN', color: 'bg-cyan-50 text-cyan-600 hover:bg-cyan-100' },
    { emoji: '📝', text: 'Draft an email for me', shortLabel: 'Email', color: 'bg-orange-50 text-orange-600 hover:bg-orange-100' },
  ],
  manager: [
    { emoji: '📊', text: 'Show team attendance this month', shortLabel: 'Team Attendance', color: 'bg-sky-50 text-sky-600 hover:bg-sky-100' },
    { emoji: '📋', text: 'View pending approvals', shortLabel: 'Approvals', color: 'bg-amber-50 text-amber-600 hover:bg-amber-100' },
    { emoji: '📈', text: 'Team attendance rate this month', shortLabel: 'Rate', color: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' },
    { emoji: '🏖️', text: 'Who is on leave recently', shortLabel: 'On Leave', color: 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100' },
    { emoji: '👥', text: 'Show my team members', shortLabel: 'Team', color: 'bg-purple-50 text-purple-600 hover:bg-purple-100' },
    { emoji: '💰', text: 'Check my salary details', shortLabel: 'My Salary', color: 'bg-rose-50 text-rose-600 hover:bg-rose-100' },
  ],
  admin: [
    { emoji: '🔍', text: 'Search employee info', shortLabel: 'Search', color: 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100' },
    { emoji: '👥', text: 'Total active employees', shortLabel: 'Headcount', color: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' },
    { emoji: '📊', text: 'Company attendance anomalies', shortLabel: 'Anomalies', color: 'bg-amber-50 text-amber-600 hover:bg-amber-100' },
    { emoji: '✏️', text: 'Update employee info', shortLabel: 'Update', color: 'bg-purple-50 text-purple-600 hover:bg-purple-100' },
    { emoji: '💰', text: 'Company stats overview', shortLabel: 'Stats', color: 'bg-rose-50 text-rose-600 hover:bg-rose-100' },
    { emoji: '📋', text: 'View pending approvals', shortLabel: 'Approvals', color: 'bg-sky-50 text-sky-600 hover:bg-sky-100' },
  ],
};

const SUGGESTIONS: Record<UserRole, string[]> = {
  employee: [
    'What is my remaining leave balance?',
    'My laptop won\'t connect to the VPN',
    'Explain my payroll deductions this month',
    'How do I request a new software license?',
  ],
  manager: [
    'Show team attendance this month',
    'View pending approvals',
    'Team attendance rate this month',
    'Who is on leave recently',
  ],
  admin: [
    'Search employee Zhang Wei',
    'How many active employees total',
    'Company-wide attendance anomalies',
    'Change employee Liu Yang\'s department',
  ],
};

const SUGGESTION_ICONS: Record<UserRole, string[]> = {
  employee: ['🏖️', '💻', '💰', '🔑'],
  manager: ['📊', '📋', '📈', '🏖️'],
  admin: ['🔍', '👥', '📊', '✏️'],
};

export function HomeContent({ user }: HomeContentProps) {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tools, setTools] = useState<ChatTool[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const shortcutUsageRef = useRef<Record<string, number>>({});

  // Detect user role - in production, this would come from JWT
  const userRole: UserRole = user?.role?.toLowerCase() === 'admin' ? 'admin'
    : user?.role?.toLowerCase() === 'manager' ? 'manager'
    : 'employee';

  // Load shortcuts usage from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ai_hr_shortcut_usage');
      if (saved) {
        shortcutUsageRef.current = JSON.parse(saved);
      }
    } catch {
      shortcutUsageRef.current = {};
    }
  }, []);

  const trackShortcutUsage = (text: string) => {
    shortcutUsageRef.current[text] = (shortcutUsageRef.current[text] || 0) + 1;
    try {
      localStorage.setItem('ai_hr_shortcut_usage', JSON.stringify(shortcutUsageRef.current));
    } catch {
      // Ignore localStorage errors
    }
  };

  // Get smart shortcuts - top 5 by usage frequency
  const getSmartShortcuts = useCallback(() => {
    const allShortcuts = ROLE_SHORTCUTS[userRole] || ROLE_SHORTCUTS.employee;
    const usage = shortcutUsageRef.current;

    return [...allShortcuts]
      .sort((a, b) => (usage[b.text] || 0) - (usage[a.text] || 0))
      .slice(0, 5);
  }, [userRole]);

  // Get time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('chat.greeting.morning');
    if (hour < 18) return t('chat.greeting.afternoon');
    return t('chat.greeting.evening');
  };

  // Load tools on mount
  useEffect(() => {
    const loadTools = async () => {
      try {
        const result = await api.getChatTools();
        setTools(result.data);
      } catch (error) {
        console.error(t('errors.loadingFailed'), error);
      }
    };
    loadTools();
  }, [t]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (content: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const stream = await api.sendChatMessage([
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content },
      ]);

      if (!stream) {
        throw new Error('No stream returned');
      }

      const assistantMessageId = `assistant-${Date.now()}`;
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isStreaming: true,
      };
      setMessages((prev) => [...prev, assistantMessage]);

      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let fullContent = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          fullContent += chunk;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? { ...msg, content: fullContent }
                : msg
            )
          );
        }
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? { ...msg, isStreaming: false }
            : msg
        )
      );
    } catch (error) {
      console.error(t('chat.errors.aiError'), error);
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: t('chat.errors.aiError'),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = (query: string) => {
    handleSend(query);
  };

  const handleClear = () => {
    setMessages([]);
  };

  const smartShortcuts = getSmartShortcuts();
  const suggestions = SUGGESTIONS[userRole] || SUGGESTIONS.employee;
  const suggestionIcons = SUGGESTION_ICONS[userRole] || SUGGESTION_ICONS.employee;

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-slate-50 to-slate-100/80">
      {/* Greeting Header */}
      {messages.length === 0 && (
        <div className="flex flex-col items-center justify-center flex-1 px-4 py-12">
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-indigo-400 to-purple-400 blur-2xl opacity-20 scale-110" />
            <div className="relative rounded-3xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 p-5 shadow-xl shadow-indigo-200/40">
              <Bot className="w-10 h-10 text-white" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-slate-800 mb-2">
            {getGreeting()}, {user?.name || 'Guest'}!
          </h1>
          <p className="text-slate-600 text-center max-w-md mb-8">
            {userRole === 'admin' && "HR command center ready. What workforce matters can I help with today?"}
            {userRole === 'manager' && "Your team is waiting. How can I help you manage your team today?"}
            {userRole === 'employee' && "I'm your AI HR & IT Assistant. How can I help you today?"}
          </p>

          {/* Suggested Questions */}
          <div className="w-full max-w-2xl mb-8">
            <p className="text-sm text-slate-400 mb-3 text-center">Suggested questions</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => handleQuickAction(s)}
                  className="group flex text-left items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 backdrop-blur-sm p-4 text-sm text-slate-600 shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-100/30 hover:-translate-y-0.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-50 to-purple-50 text-indigo-500 group-hover:from-indigo-100 group-hover:to-purple-100 transition-colors">
                    {suggestionIcons[i] || '💬'}
                  </span>
                  <span className="leading-snug">{s}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((message) => (
          <div key={message.id}>
            <ChatMessage
              role={message.role}
              content={message.content}
              timestamp={message.timestamp}
              isStreaming={message.isStreaming}
            />
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Action Bar */}
      {messages.length > 0 && (
        <div className="px-4 py-3 border-b border-slate-200 bg-white/50 backdrop-blur-sm">
          <div className="flex gap-2 overflow-x-auto pb-1 max-w-3xl mx-auto">
            {smartShortcuts.map((shortcut, i) => (
              <button
                key={i}
                onClick={() => {
                  trackShortcutUsage(shortcut.text);
                  handleQuickAction(shortcut.text);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-all duration-200 whitespace-nowrap border ${shortcut.color}`}
              >
                {shortcut.emoji} {shortcut.shortLabel}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area */}
      {messages.length > 0 && (
        <div className="flex items-center justify-center gap-2 py-2">
          <button
            onClick={handleClear}
            className="flex items-center gap-2 px-4 py-2 text-sm text-slate-500 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        </div>
      )}
      <ChatInput onSend={handleSend} isLoading={isLoading} />
    </div>
  );
}
