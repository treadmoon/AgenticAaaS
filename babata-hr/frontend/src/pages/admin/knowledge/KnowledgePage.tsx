import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../lib/api';
import { BookOpen, Plus, Edit2, Trash2, ArrowLeft, Save } from 'lucide-react';
import { PermissionGuard } from '../../../components/PermissionGuard';

interface Document {
  id: string;
  title: string;
  content: string;
  categoryId?: string;
  version: number;
  status: string;
  updatedAt: string;
}

export function KnowledgePage() {
  const { t } = useTranslation();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Document | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const categories = [
    { id: 'cat_policies', name: t('admin.knowledge.categories.policies'), icon: '📋' },
    { id: 'cat_handbook', name: t('admin.knowledge.categories.handbook'), icon: '📖' },
    { id: 'cat_it', name: t('admin.knowledge.categories.it'), icon: '💻' },
  ];

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.getDocuments();
      setDocuments(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const filteredDocs = selectedCategory
    ? documents.filter(d => d.categoryId === selectedCategory)
    : documents;

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.title.trim() || !editing.content.trim()) {
      alert(t('admin.knowledge.title') + ' ' + t('common.error'));
      return;
    }

    setSaving(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setEditing(null);
      setIsNew(false);
      loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('admin.knowledge.confirmDelete'))) return;
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.deleteFailed'));
    }
  };

  const handleNew = () => {
    setEditing({
      id: '',
      title: '',
      content: '',
      categoryId: selectedCategory || undefined,
      version: 1,
      status: 'active',
      updatedAt: new Date().toISOString(),
    });
    setIsNew(true);
  };

  const handleEdit = (doc: Document) => {
    setEditing({ ...doc });
    setIsNew(false);
  };

  const getCategoryIcon = (categoryId?: string) => {
    const cat = categories.find(c => c.id === categoryId);
    return cat?.icon || '📄';
  };

  const getCategoryName = (categoryId?: string) => {
    const cat = categories.find(c => c.id === categoryId);
    return cat?.name || t('admin.knowledge.uncategorized');
  };

  // Edit/Create View
  if (editing) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-white border-b px-4 md:px-8 py-4">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => { setEditing(null); setIsNew(false); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-lg font-bold text-slate-800">
                {isNew ? t('admin.knowledge.newDocument') : t('admin.knowledge.editDocument')}
              </h1>
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </div>

        <div className="max-w-3xl mx-auto p-4 md:p-8 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('common.name')}</label>
            <input
              type="text"
              value={editing.title}
              onChange={e => setEditing({ ...editing, title: e.target.value })}
              placeholder={t('admin.knowledge.newDocument')}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.knowledge.categories.policies').split(' ')[0]}</label>
            <select
              value={editing.categoryId || ''}
              onChange={e => setEditing({ ...editing, categoryId: e.target.value || undefined })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">{t('admin.knowledge.uncategorized')}</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.knowledge.content')}</label>
            <textarea
              value={editing.content}
              onChange={e => setEditing({ ...editing, content: e.target.value })}
              rows={20}
              placeholder={t('admin.knowledge.contentPlaceholder')}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
            />
            <p className="text-xs text-slate-400 mt-1">{t('admin.knowledge.contentHelper')}</p>
          </div>
        </div>
      </div>
    );
  }

  // List View
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b px-4 md:px-8 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-800">📚 {t('admin.knowledge.title')}</h1>
            <p className="text-sm text-slate-500">{documents.length} {t('common.total', { count: documents.length })}</p>
          </div>
          <PermissionGuard permission="CREATE_KNOWLEDGE">
            <button
              onClick={handleNew}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('admin.knowledge.newDocument')}
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex gap-1">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                !selectedCategory
                  ? 'border-indigo-600 text-indigo-600 font-medium'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t('admin.knowledge.all')}
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  selectedCategory === cat.id
                    ? 'border-indigo-600 text-indigo-600 font-medium'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {cat.icon} {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Document List */}
      <div className="max-w-3xl mx-auto p-4 md:p-8">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-slate-500">{t('common.loading')}</div>
          </div>
        ) : error ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg">{error}</div>
        ) : filteredDocs.length === 0 ? (
          <div className="text-center py-16">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">{t('admin.knowledge.noDocuments')}</p>
            <button
              onClick={handleNew}
              className="mt-4 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
            >
              {t('admin.knowledge.createFirst')} →
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDocs.map(doc => (
              <div
                key={doc.id}
                className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{getCategoryIcon(doc.categoryId)}</span>
                    <span className="font-medium text-slate-800">{doc.title}</span>
                    <span className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                      {t('admin.knowledge.version')} {doc.version}
                    </span>
                    {doc.status === 'archived' && (
                      <span className="text-xs bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded">
                        {t('admin.knowledge.archived')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 truncate">
                    {doc.content?.slice(0, 80)}...
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {t('admin.knowledge.updated')}: {new Date(doc.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex gap-1 ml-3">
                  <button
                    onClick={() => handleEdit(doc)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title={t('common.edit')}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
