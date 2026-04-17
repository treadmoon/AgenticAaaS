import { useState, useEffect } from 'react';
import { Bot } from 'lucide-react';

interface TypingIndicatorProps {
  isTyping: boolean;
}

export function TypingIndicator({ isTyping }: TypingIndicatorProps) {
  const [dots, setDots] = useState('');

  useEffect(() => {
    if (!isTyping) {
      setDots('');
      return;
    }

    const interval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 300);

    return () => clearInterval(interval);
  }, [isTyping]);

  if (!isTyping) return null;

  return (
    <div className="flex items-center gap-2 text-slate-400 text-sm">
      <Bot className="w-4 h-4" />
      <span>AI is typing{dots}</span>
    </div>
  );
}

interface SkeletonLoaderProps {
  type?: 'message' | 'toolcard' | 'notification';
}

export function SkeletonLoader({ type = 'message' }: SkeletonLoaderProps) {
  if (type === 'message') {
    return (
      <div className="flex gap-3 animate-pulse">
        <div className="w-8 h-8 rounded-full bg-slate-200" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-slate-200 rounded w-3/4" />
          <div className="h-4 bg-slate-200 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (type === 'toolcard') {
    return (
      <div className="p-4 rounded-xl border-2 border-slate-200 animate-pulse">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-200 rounded w-1/2" />
            <div className="h-3 bg-slate-200 rounded w-3/4" />
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <div className="h-8 bg-slate-200 rounded w-20" />
          <div className="h-8 bg-slate-200 rounded w-20" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-16 bg-slate-200 rounded-lg animate-pulse" />
  );
}

interface EmptyStateProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({
  title = 'No messages yet',
  subtitle = 'Start a conversation with the AI assistant',
  icon,
  action
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-4 py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-6">
        {icon || <Bot className="w-8 h-8 text-slate-400" />}
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-slate-500 max-w-sm mb-6">{subtitle}</p>
      {action && (
        <button
          onClick={action.onClick}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          {action.label}
        </button>
      )}

      {/* Suggested questions */}
      <div className="mt-8 w-full max-w-md">
        <p className="text-sm text-slate-400 mb-3">Suggested questions:</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {[
            'How do I request leave?',
            'What is the attendance policy?',
            'Who is in my team?'
          ].map((question) => (
            <button
              key={question}
              className="px-3 py-1.5 text-sm bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Animated entrance wrapper
 */
export function AnimatedEntrance({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div
      className={`transition-all duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      {children}
    </div>
  );
}
