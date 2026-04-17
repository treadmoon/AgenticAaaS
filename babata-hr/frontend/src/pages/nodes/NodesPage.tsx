import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Node } from '../../lib/api';
import { ChevronRight, ChevronDown, Building, Folder, Users } from 'lucide-react';

export function NodesPage() {
  const { t } = useTranslation();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadRootNodes();
  }, [t]);

  const loadRootNodes = async () => {
    try {
      const res = await api.getRootNodes();
      setNodes(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleExpand = async (node: Node) => {
    const newExpanded = new Set(expandedIds);
    if (newExpanded.has(node.id)) {
      newExpanded.delete(node.id);
    } else {
      newExpanded.add(node.id);
    }
    setExpandedIds(newExpanded);
  };

  const renderNode = (node: Node, level: number = 0) => {
    const hasChildren = node.type !== 'TEAM';
    const isExpanded = expandedIds.has(node.id);
    const paddingLeft = level * 24 + 16;

    const typeIcons: Record<string, typeof Building> = {
      COMPANY: Building,
      DIVISION: Folder,
      DEPARTMENT: Folder,
      TEAM: Users,
    };
    const Icon = typeIcons[node.type] || Folder;

    const typeColors: Record<string, string> = {
      COMPANY: 'bg-purple-100 text-purple-700',
      DIVISION: 'bg-blue-100 text-blue-700',
      DEPARTMENT: 'bg-green-100 text-green-700',
      TEAM: 'bg-orange-100 text-orange-700',
    };

    return (
      <div key={node.id}>
        <div
          className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 border-b border-slate-100 cursor-pointer"
          style={{ paddingLeft }}
        >
          {hasChildren && (
            <button
              onClick={() => toggleExpand(node)}
              className="p-1 hover:bg-slate-200 rounded transition-colors"
            >
              {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          )}
          {!hasChildren && <div className="w-6" />}

          <Icon size={20} className="text-slate-400" />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-800">{node.name}</span>
              <span className={`px-2 py-0.5 text-xs font-medium rounded ${typeColors[node.type]}`}>
                {t(`nodes.type.${node.type}`)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-500">
            <div className="text-right">
              <div className="text-xs text-slate-400">{t('nodes.budget')}</div>
              <div>${node.budgetLimit.toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">{t('nodes.hcQuota')}</div>
              <div>{node.hcQuota}</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-800">{t('nodes.title')}</h2>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4">{error}</div>
      )}

      {isLoading ? (
        <div className="text-center py-12 text-slate-500">{t('common.loading')}</div>
      ) : nodes.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-8 text-center text-slate-500">
          {t('nodes.noNodes')}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
            <span>{t('common.name')}</span>
            <div className="flex items-center gap-16">
              <span>{t('nodes.budget')}</span>
              <span>{t('nodes.hcQuota')}</span>
            </div>
          </div>
          {nodes.map((node) => renderNode(node))}
        </div>
      )}
    </div>
  );
}
