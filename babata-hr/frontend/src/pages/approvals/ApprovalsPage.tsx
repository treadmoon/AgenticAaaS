import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { Check, X, Plus } from 'lucide-react';
import { PermissionGuard } from '../../components/PermissionGuard';

interface Approval {
  id: string;
  type: string;
  payload: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  applicantName: string;
  applicantDept?: string;
  currentStep: number;
  totalSteps: number;
  createdAt: string;
}

function formatPayload(type: string, payload: Record<string, any>, t: (key: string) => string): string {
  switch (type) {
    case 'leave':
      return `${payload.leaveType || payload.leave_type || ''} ${payload.startDate || payload.start_date || ''} ~ ${payload.endDate || payload.end_date || ''}`;
    case 'expense':
      return `¥${Number(payload.amount || 0).toLocaleString()} · ${payload.expenseType || payload.expense_type || ''}`;
    case 'overtime':
      return `${payload.date || ''} · ${payload.hours || ''}${t('approvals.hoursUnit')}`;
    default:
      return '';
  }
}

export function ApprovalsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'pending' | 'mine' | 'done'>('pending');
  const [items, setItems] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.getApprovals(tab);
      setItems(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setLoading(false);
    }
  }, [tab, t]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setActionLoading(id);
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.saveFailed'));
    } finally {
      setActionLoading(null);
    }
  };

  const tabs = [
    { key: 'pending' as const, label: t('approvals.tabs.pending'), icon: '📥' },
    { key: 'mine' as const, label: t('approvals.tabs.mine'), icon: '📤' },
    { key: 'done' as const, label: t('approvals.tabs.done'), icon: '✅' },
  ];

  const typeLabels: Record<string, string> = {
    leave: t('approvals.types.leave'),
    expense: t('approvals.types.expense'),
    overtime: t('approvals.types.overtime'),
    attendance_fix: t('approvals.types.attendance_fix'),
    transfer: t('approvals.types.transfer'),
    salary_adjust: t('approvals.types.salary_adjust'),
  };

  const typeIcons: Record<string, string> = {
    leave: '🏖️',
    expense: '🧾',
    overtime: '⏰',
    attendance_fix: '📋',
    transfer: '🔄',
    salary_adjust: '💰',
  };

  const statusStyles: Record<string, { label: string; cls: string }> = {
    pending: { label: t('approvals.status.pending'), cls: 'bg-yellow-100 text-yellow-700' },
    approved: { label: t('approvals.status.approved'), cls: 'bg-green-100 text-green-700' },
    rejected: { label: t('approvals.status.rejected'), cls: 'bg-red-100 text-red-700' },
    cancelled: { label: t('approvals.status.cancelled'), cls: 'bg-gray-100 text-gray-500' },
  };

  const noDataMessages: Record<string, string> = {
    pending: t('approvals.noData.pending'),
    mine: t('approvals.noData.mine'),
    done: t('approvals.noData.done'),
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b px-4 md:px-8 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-800">{t('approvals.title')}</h1>
          <button
            onClick={() => setItems([])}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('approvals.newRequest')}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex gap-1">
            {tabs.map((tabItem) => (
              <button
                key={tabItem.key}
                onClick={() => setTab(tabItem.key)}
                className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  tab === tabItem.key
                    ? 'border-indigo-600 text-indigo-600 font-medium'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {tabItem.icon} {tabItem.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto p-4 md:p-8">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-slate-500">{t('common.loading')}</div>
          </div>
        ) : error ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg">{error}</div>
        ) : items.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-3xl mb-2">
              {tab === 'pending' ? '📥' : tab === 'mine' ? '📤' : '✅'}
            </p>
            <p className="text-slate-500">{noDataMessages[tab]}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const statusStyle = statusStyles[item.status] || statusStyles.pending;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{typeIcons[item.type] || '📄'}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-800">
                          {typeLabels[item.type] || item.type}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${statusStyle.cls}`}>
                          {statusStyle.label}
                        </span>
                        {item.totalSteps > 1 && item.status === 'pending' && (
                          <span className="text-xs text-slate-400">
                            {t('approvals.step', { current: item.currentStep, total: item.totalSteps })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.applicantName}
                        {item.applicantDept ? ` · ${item.applicantDept}` : ''} ·{' '}
                        {formatPayload(item.type, item.payload, t)}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {new Date(item.createdAt).toLocaleDateString('zh-CN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  {item.status === 'pending' && (
                    <div className="flex items-center gap-1 ml-3">
                      {tab === 'pending' ? (
                        <PermissionGuard permission="APPROVE">
                          <button
                            onClick={() => handleAction(item.id, 'approve')}
                            disabled={actionLoading === item.id}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
                            title={t('approvals.approve')}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </PermissionGuard>
                      ) : null}
                      {tab === 'pending' ? (
                        <PermissionGuard permission="REJECT">
                          <button
                            onClick={() => handleAction(item.id, 'reject')}
                            disabled={actionLoading === item.id}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title={t('approvals.reject')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </PermissionGuard>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
