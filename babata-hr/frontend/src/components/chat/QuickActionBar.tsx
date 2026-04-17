import { Calendar, Clock, FileText, Shield, Users, HelpCircle, Settings } from 'lucide-react';

export interface QuickAction {
  id: string;
  label: string;
  icon: string;
  query: string;
}

const defaultActions: QuickAction[] = [
  { id: 'leave', label: 'Request Leave', icon: 'calendar', query: 'I want to request a leave' },
  { id: 'attendance', label: 'Check Attendance', icon: 'clock', query: 'Show my attendance records' },
  { id: 'policy', label: 'Policy Question', icon: 'file-text', query: 'What is the company policy on' },
  { id: 'it', label: 'IT Support', icon: 'shield', query: 'I need IT support for' },
  { id: 'org', label: 'Team Info', icon: 'users', query: 'Who is in my team' },
  { id: 'help', label: 'General Help', icon: 'help-circle', query: 'Help me with' },
];

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  calendar: Calendar,
  clock: Clock,
  'file-text': FileText,
  shield: Shield,
  users: Users,
  'help-circle': HelpCircle,
  settings: Settings,
};

interface QuickActionBarProps {
  actions?: QuickAction[];
  onAction: (query: string) => void;
}

export function QuickActionBar({ actions = defaultActions, onAction }: QuickActionBarProps) {
  return (
    <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {actions.map((action) => {
          const Icon = iconMap[action.icon] || HelpCircle;
          return (
            <button
              key={action.id}
              onClick={() => onAction(action.query)}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-full whitespace-nowrap hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
            >
              <Icon className="w-4 h-4" />
              {action.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
