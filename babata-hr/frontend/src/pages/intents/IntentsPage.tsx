import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Intent } from '../../lib/api';
import { Plus, Check, X, Play } from 'lucide-react';

export function IntentsPage() {
  const { t } = useTranslation();
  const [intents, setIntents] = useState<Intent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    loadIntents();
  }, [t]);

  const loadIntents = async () => {
    try {
      const res = await api.getIntents({ limit: 100 });
      setIntents(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'reject' | 'cancel' | 'execute') => {
    try {
      switch (action) {
        case 'approve':
          await api.approveIntent(id);
          break;
        case 'reject':
          await api.rejectIntent(id);
          break;
        case 'cancel':
          await api.cancelIntent(id);
          break;
        case 'execute':
          await api.executeIntent(id);
          break;
      }
      loadIntents();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('errors.saveFailed'));
    }
  };

  const statusColors: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-700',
    APPROVED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
    EXECUTED: 'bg-blue-100 text-blue-700',
    CANCELLED: 'bg-gray-100 text-gray-700',
  };

  const typeColors: Record<string, string> = {
    ASSIGN: 'bg-indigo-100 text-indigo-700',
    TRANSFER: 'bg-cyan-100 text-cyan-700',
    TERMINATE: 'bg-red-100 text-red-700',
    UPDATE_COMP: 'bg-amber-100 text-amber-700',
  };

  const filteredIntents = filter
    ? intents.filter((i) => i.status === filter)
    : intents;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-800">{t('intents.title')}</h2>
        <Link
          to="/intents/new"
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus size={20} />
          {t('intents.createIntent')}
        </Link>
      </div>

      <div className="flex gap-2 mb-4">
        {['', 'PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'CANCELLED'].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              filter === status
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {status ? t(`intents.status.${status}`) : t('common.all')}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4">{error}</div>
      )}

      {isLoading ? (
        <div className="text-center py-12 text-slate-500">{t('common.loading')}</div>
      ) : filteredIntents.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-8 text-center text-slate-500">
          {t('intents.noIntents')}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.type')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Actor ID</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Position</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.reason')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.status')}</th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredIntents.map((intent) => (
                <tr key={intent.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${typeColors[intent.type]}`}>
                      {t(`intents.intentType.${intent.type}`)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-mono text-slate-600">
                    {intent.actorId.slice(0, 8)}...
                  </td>
                  <td className="px-6 py-4 text-sm font-mono text-slate-600">
                    {intent.positionId ? (
                      intent.positionId.slice(0, 8)
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-600 max-w-xs truncate">
                    {intent.reason || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[intent.status]}`}>
                      {t(`intents.status.${intent.status}`)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1">
                      {intent.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleAction(intent.id, 'approve')}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title={t('intents.approve')}
                          >
                            <Check size={16} />
                          </button>
                          <button
                            onClick={() => handleAction(intent.id, 'reject')}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title={t('intents.reject')}
                          >
                            <X size={16} />
                          </button>
                          <button
                            onClick={() => handleAction(intent.id, 'cancel')}
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title={t('intents.cancel')}
                          >
                            <X size={16} />
                          </button>
                        </>
                      )}
                      {intent.status === 'APPROVED' && (
                        <button
                          onClick={() => handleAction(intent.id, 'execute')}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title={t('intents.execute')}
                        >
                          <Play size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
