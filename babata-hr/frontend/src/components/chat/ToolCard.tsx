import { useState } from 'react';
import { CheckCircle, XCircle, Loader2, Calendar, User, FileText, Shield, Settings } from 'lucide-react';

export interface ToolCardProps {
  id: string;
  name: string;
  description: string;
  category?: 'hr' | 'it' | 'org';
  onExecute?: (id: string) => void;
  onDismiss?: (id: string) => void;
  status?: 'idle' | 'loading' | 'success' | 'error';
}

const categoryIcons = {
  hr: Calendar,
  it: Shield,
  org: User,
};

const categoryColors = {
  hr: 'border-blue-200 bg-blue-50 hover:bg-blue-100',
  it: 'border-purple-200 bg-purple-50 hover:bg-purple-100',
  org: 'border-green-200 bg-green-50 hover:bg-green-100',
};

export function ToolCard({
  id,
  name,
  description,
  category = 'hr',
  onExecute,
  onDismiss,
  status = 'idle',
}: ToolCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const Icon = categoryIcons[category];

  const handleExecute = () => {
    if (status === 'idle' && onExecute) {
      onExecute(id);
    }
  };

  const handleDismiss = () => {
    if (onDismiss) {
      onDismiss(id);
    }
  };

  return (
    <div
      className={`relative p-4 rounded-xl border-2 transition-all duration-200 ${
        categoryColors[category]
      } ${status !== 'idle' ? 'opacity-75' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div
          className={`p-2 rounded-lg ${
            category === 'hr'
              ? 'bg-blue-100 text-blue-600'
              : category === 'it'
              ? 'bg-purple-100 text-purple-600'
              : 'bg-green-100 text-green-600'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-slate-900 truncate">{name}</h4>
          <p className="text-sm text-slate-600 line-clamp-2">{description}</p>
        </div>
      </div>

      {/* Status indicator */}
      {status === 'loading' && (
        <div className="flex items-center gap-2 mt-3 text-blue-600">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Processing...</span>
        </div>
      )}

      {status === 'success' && (
        <div className="flex items-center gap-2 mt-3 text-green-600">
          <CheckCircle className="w-4 h-4" />
          <span className="text-sm">Success!</span>
        </div>
      )}

      {status === 'error' && (
        <div className="flex items-center gap-2 mt-3 text-red-600">
          <XCircle className="w-4 h-4" />
          <span className="text-sm">Failed. Please try again.</span>
        </div>
      )}

      {/* Actions */}
      {status === 'idle' && (
        <div
          className={`flex gap-2 mt-3 transition-opacity duration-200 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <button
            onClick={handleExecute}
            className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Execute
          </button>
          <button
            onClick={handleDismiss}
            className="px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

// Tool card for displaying forms/inputs
export interface FormToolCardProps {
  id: string;
  title: string;
  fields: Array<{
    name: string;
    label: string;
    type: 'text' | 'date' | 'select' | 'textarea';
    placeholder?: string;
    options?: string[];
  }>;
  onSubmit: (id: string, data: Record<string, string>) => void;
  onCancel: (id: string) => void;
}

export function FormToolCard({ id, title, fields, onSubmit, onCancel }: FormToolCardProps) {
  const [formData, setFormData] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(id, formData);
  };

  return (
    <div className="p-4 rounded-xl border-2 border-slate-200 bg-white">
      <h4 className="font-semibold text-slate-900 mb-3">{title}</h4>
      <form onSubmit={handleSubmit} className="space-y-3">
        {fields.map((field) => (
          <div key={field.name}>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {field.label}
            </label>
            {field.type === 'select' ? (
              <select
                value={formData[field.name] || ''}
                onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">{field.placeholder || 'Select...'}</option>
                {field.options?.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' ? (
              <textarea
                value={formData[field.name] || ''}
                onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                placeholder={field.placeholder}
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            ) : (
              <input
                type={field.type}
                value={formData[field.name] || ''}
                onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                placeholder={field.placeholder}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Submit
          </button>
          <button
            type="button"
            onClick={() => onCancel(id)}
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
