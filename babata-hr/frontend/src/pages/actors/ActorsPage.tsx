import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Actor } from '../../lib/api';
import { Plus, Pencil, Trash2 } from 'lucide-react';

export function ActorsPage() {
  const { t } = useTranslation();
  const [actors, setActors] = useState<Actor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingActor, setEditingActor] = useState<Actor | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    skillTags: '',
    status: 'ONBOARDING' as Actor['status'],
  });

  useEffect(() => {
    loadActors();
  }, [t]);

  const loadActors = async () => {
    try {
      const res = await api.getActors({ limit: 100 });
      setActors(res.data);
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
        ...formData,
        skillTags: formData.skillTags ? formData.skillTags.split(',').map((s) => s.trim()) : [],
      };

      if (editingActor) {
        await api.updateActor(editingActor.id, data);
      } else {
        await api.createActor(data);
      }

      setShowModal(false);
      setEditingActor(null);
      setFormData({ name: '', email: '', skillTags: '', status: 'ONBOARDING' });
      loadActors();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('errors.saveFailed'));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('actors.confirmDelete'))) return;
    try {
      await api.deleteActor(id);
      loadActors();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('errors.deleteFailed'));
    }
  };

  const statusColors: Record<string, string> = {
    ONBOARDING: 'bg-blue-100 text-blue-700',
    ACTIVE: 'bg-green-100 text-green-700',
    INACTIVE: 'bg-gray-100 text-gray-700',
    OFFBOARDING: 'bg-yellow-100 text-yellow-700',
    TERMINATED: 'bg-red-100 text-red-700',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-800">{t('actors.title')}</h2>
        <button
          onClick={() => {
            setEditingActor(null);
            setFormData({ name: '', email: '', skillTags: '', status: 'ONBOARDING' });
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus size={20} />
          {t('actors.addActor')}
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
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.email')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.status')}</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('actors.skills')}</th>
                <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {actors.map((actor) => (
                <tr key={actor.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-medium text-slate-800">{actor.name}</td>
                  <td className="px-6 py-4 text-slate-600">{actor.email}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[actor.status]}`}>
                      {t(`actors.status.${actor.status}`)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    <div className="flex flex-wrap gap-1">
                      {actor.skillTags?.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setEditingActor(actor);
                          setFormData({
                            name: actor.name,
                            email: actor.email,
                            skillTags: actor.skillTags?.join(', ') || '',
                            status: actor.status,
                          });
                          setShowModal(true);
                        }}
                        className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(actor.id)}
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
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
              {editingActor ? t('actors.editActor') : t('actors.addActor')}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.name')}</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.email')}</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('actors.skills')}</label>
                <input
                  type="text"
                  value={formData.skillTags}
                  onChange={(e) => setFormData({ ...formData, skillTags: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder={t('actors.skillTagsPlaceholder')}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.status')}</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as Actor['status'] })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="ONBOARDING">{t('actors.status.ONBOARDING')}</option>
                  <option value="ACTIVE">{t('actors.status.ACTIVE')}</option>
                  <option value="INACTIVE">{t('actors.status.INACTIVE')}</option>
                  <option value="OFFBOARDING">{t('actors.status.OFFBOARDING')}</option>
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
                  {editingActor ? t('common.save') : t('common.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
