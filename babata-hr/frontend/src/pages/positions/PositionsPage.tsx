import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Position } from '../../lib/api';
import { Plus, Pencil } from 'lucide-react';

export function PositionsPage() {
  const { t } = useTranslation();
  const [positions, setPositions] = useState<Position[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    nodeId: '',
    reportsToId: '',
    status: 'VACANT' as Position['status'],
  });

  useEffect(() => {
    loadPositions();
  }, [t]);

  const loadPositions = async () => {
    try {
      const res = await api.getPositions({ limit: 100 });
      setPositions(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = {
        title: formData.title,
        nodeId: formData.nodeId,
        reportsToId: formData.reportsToId || undefined,
        status: formData.status,
      };

      if (editingPosition) {
        await api.updatePosition(editingPosition.id, data);
      } else {
        await api.createPosition(data);
      }

      setShowModal(false);
      setEditingPosition(null);
      setFormData({ title: '', nodeId: '', reportsToId: '', status: 'VACANT' });
      loadPositions();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('errors.saveFailed'));
    }
  };

  const statusColors: Record<string, string> = {
    VACANT: 'bg-yellow-100 text-yellow-700',
    OCCUPIED: 'bg-green-100 text-green-700',
    ARCHIVED: 'bg-gray-100 text-gray-700',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-800">{t('positions.title')}</h2>
        <button
          onClick={() => {
            setEditingPosition(null);
            setFormData({ title: '', nodeId: '', reportsToId: '', status: 'VACANT' });
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus size={20} />
          {t('positions.addPosition')}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4">{error}</div>
      )}

      {isLoading ? (
        <div className="text-center py-12 text-slate-500">{t('common.loading')}</div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.name')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('positions.nodeId')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('positions.reportsTo')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.status')}</th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {positions.map((position) => (
                <tr key={position.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-medium text-slate-800">{position.title}</td>
                  <td className="px-6 py-4 text-slate-600 text-sm font-mono">{position.nodeId.slice(0, 8)}...</td>
                  <td className="px-6 py-4 text-slate-600 text-sm">
                    {position.reportsToId ? (
                      <span className="font-mono">{position.reportsToId.slice(0, 8)}...</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[position.status]}`}>
                      {t(`positions.status.${position.status}`)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => {
                        setEditingPosition(position);
                        setFormData({
                          title: position.title,
                          nodeId: position.nodeId,
                          reportsToId: position.reportsToId || '',
                          status: position.status,
                        });
                        setShowModal(true);
                      }}
                      className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      <Pencil size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-4">
              {editingPosition ? t('positions.editPosition') : t('positions.addPosition')}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.name')}</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('positions.nodeId')}</label>
                <input
                  type="text"
                  value={formData.nodeId}
                  onChange={(e) => setFormData({ ...formData, nodeId: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="UUID"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('positions.reportsTo')}</label>
                <input
                  type="text"
                  value={formData.reportsToId}
                  onChange={(e) => setFormData({ ...formData, reportsToId: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="Position UUID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.status')}</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as Position['status'] })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="VACANT">{t('positions.status.VACANT')}</option>
                  <option value="OCCUPIED">{t('positions.status.OCCUPIED')}</option>
                  <option value="ARCHIVED">{t('positions.status.ARCHIVED')}</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  {editingPosition ? t('common.save') : t('common.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
