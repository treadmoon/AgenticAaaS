import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../../lib/api';
import {
  Users,
  Briefcase,
  GitBranch,
  FileText,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

interface DashboardStats {
  actors: { total: number; active: number; onboarding: number };
  positions: { total: number; vacant: number; occupied: number };
  nodes: { total: number };
  intents: { pending: number; approved: number; rejected: number; executed: number };
}

export function DashboardPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStats = async () => {
      try {
        const result = await api.getDashboardStats();
        setStats(result.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, [t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-500">{t('common.loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 text-red-600 p-4 rounded-lg">
        {error}
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    {
      label: t('nav.actors'),
      value: stats.actors.total,
      subValue: `${stats.actors.active} ${t('dashboard.active')}`,
      icon: Users,
      color: 'bg-blue-50 text-blue-600',
      href: '/actors',
    },
    {
      label: t('nav.positions'),
      value: stats.positions.total,
      subValue: `${stats.positions.vacant} ${t('dashboard.vacant')}`,
      icon: Briefcase,
      color: 'bg-purple-50 text-purple-600',
      href: '/positions',
    },
    {
      label: t('nav.organization'),
      value: stats.nodes.total,
      subValue: t('dashboard.stats.nodes'),
      icon: GitBranch,
      color: 'bg-emerald-50 text-emerald-600',
      href: '/nodes',
    },
    {
      label: t('nav.intents'),
      value: stats.intents.pending,
      subValue: t('dashboard.pending'),
      icon: FileText,
      color: 'bg-amber-50 text-amber-600',
      href: '/intents',
    },
  ];

  const intentStats = [
    {
      label: t('dashboard.pending'),
      value: stats.intents.pending,
      icon: Clock,
      color: 'text-yellow-600 bg-yellow-50',
    },
    {
      label: t('dashboard.approved'),
      value: stats.intents.approved,
      icon: CheckCircle,
      color: 'text-green-600 bg-green-50',
    },
    {
      label: t('dashboard.rejected'),
      value: stats.intents.rejected,
      icon: XCircle,
      color: 'text-red-600 bg-red-50',
    },
    {
      label: t('dashboard.executed'),
      value: stats.intents.executed,
      icon: AlertCircle,
      color: 'text-blue-600 bg-blue-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{t('nav.aiAssistant')}</h2>
          <p className="text-slate-500 text-sm mt-1">{t('app.tagline')}</p>
        </div>
        <Link
          to="/"
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          {t('chat.placeholder')}
        </Link>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.href}
              className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 hover:shadow-md hover:border-slate-200 transition-all group"
            >
              <div className="flex items-start justify-between">
                <div className={`p-2.5 rounded-lg ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
              </div>
              <div className="mt-4">
                <div className="text-3xl font-bold text-slate-800">{card.value}</div>
                <div className="text-sm font-medium text-slate-600 mt-1">{card.label}</div>
                <div className="text-xs text-slate-400 mt-0.5">{card.subValue}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Intent Status */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
        <h3 className="font-semibold text-slate-800 mb-4">{t('dashboard.intentStatus')}</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {intentStats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="flex items-center gap-3 p-3 rounded-lg border border-slate-100">
                <div className={`p-2 rounded-lg ${stat.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-800">{stat.value}</div>
                  <div className="text-xs text-slate-500">{stat.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
        <h3 className="font-semibold text-slate-800 mb-4">{t('dashboard.quickActions')}</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link
            to="/actors"
            className="flex items-center gap-2 px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors text-sm font-medium text-slate-700"
          >
            <Users className="w-4 h-4" />
            {t('nav.actors')}
          </Link>
          <Link
            to="/positions"
            className="flex items-center gap-2 px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors text-sm font-medium text-slate-700"
          >
            <Briefcase className="w-4 h-4" />
            {t('nav.positions')}
          </Link>
          <Link
            to="/nodes"
            className="flex items-center gap-2 px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors text-sm font-medium text-slate-700"
          >
            <GitBranch className="w-4 h-4" />
            {t('nav.organization')}
          </Link>
          <Link
            to="/intents"
            className="flex items-center gap-2 px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors text-sm font-medium text-slate-700"
          >
            <FileText className="w-4 h-4" />
            {t('nav.intents')}
          </Link>
        </div>
      </div>
    </div>
  );
}
