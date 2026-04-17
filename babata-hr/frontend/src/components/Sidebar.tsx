import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Users, Briefcase, GitBranch, FileText, LayoutDashboard, CheckSquare, BookOpen, Building } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof MessageSquare;
  permission?: string;
  roles?: ('ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE')[];
}

export function Sidebar() {
  const { t } = useTranslation();
  const location = useLocation();
  const { hasPermission, hasRole } = useAuth();

  const navItems: NavItem[] = [
    { to: '/', label: t('nav.aiAssistant'), icon: MessageSquare },
    { to: '/admin/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, roles: ['ADMIN', 'HR'] },
    { to: '/actors', label: t('nav.actors'), icon: Users, permission: 'VIEW_ACTORS' },
    { to: '/positions', label: t('nav.positions'), icon: Briefcase, permission: 'VIEW_POSITIONS' },
    { to: '/nodes', label: t('nav.organization'), icon: GitBranch, permission: 'VIEW_NODES' },
    { to: '/intents', label: t('nav.intents'), icon: FileText, permission: 'VIEW_INTENTS' },
    { to: '/approvals', label: t('nav.approvals'), icon: CheckSquare, permission: 'VIEW_APPROVALS' },
    { to: '/admin/knowledge', label: t('nav.knowledge'), icon: BookOpen, permission: 'VIEW_KNOWLEDGE' },
    { to: '/admin/org', label: t('admin.org.title'), icon: Building, permission: 'VIEW_ORG' },
  ];

  const visibleNavItems = navItems.filter((item) => {
    // Check role restrictions first
    if (item.roles && item.roles.length > 0) {
      if (!hasRole(...item.roles)) return false;
    }
    // Check permission requirements
    if (item.permission && !hasPermission(item.permission)) return false;
    return true;
  });

  return (
    <aside className="w-64 bg-slate-800 text-white flex flex-col">
      <div className="p-6">
        <h2 className="text-lg font-bold">{t('app.name')}</h2>
        <p className="text-xs text-slate-400 mt-1">{t('app.tagline')}</p>
      </div>
      <nav className="flex-1 px-4">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to ||
            (item.to !== '/' && location.pathname.startsWith(item.to));

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg mb-1 transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <p className="text-xs text-slate-500">{t('app.version')} 1.0.0</p>
      </div>
    </aside>
  );
}
