import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../lib/api';
import { Building2, Users, Briefcase, Plus, Edit2, ArrowLeft, Save, X } from 'lucide-react';

interface Department {
  id: string;
  name: string;
  code?: string;
  parentId?: string;
  managerId?: string;
  sortOrder: number;
}

interface Position {
  id: string;
  name: string;
  code?: string;
  departmentId?: string;
}

interface JobLevel {
  id: string;
  name: string;
  code: string;
  track: string;
  level: number;
  salaryMin?: number;
  salaryMax?: number;
}

export function OrgPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'chart' | 'departments' | 'positions' | 'job_levels'>('chart');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [jobLevels, setJobLevels] = useState<JobLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<any>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);

  const TABS = [
    { key: 'chart' as const, label: t('admin.org.tabs.chart'), icon: '🗂️' },
    { key: 'departments' as const, label: t('admin.org.tabs.departments'), icon: '🏢' },
    { key: 'positions' as const, label: t('admin.org.tabs.positions'), icon: '💼' },
    { key: 'job_levels' as const, label: t('admin.org.tabs.job_levels'), icon: '📊' },
  ];

  const loadOrgData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.getOrgData();
      setDepartments(result.data.departments || []);
      setPositions(result.data.positions || []);
      setJobLevels(result.data.jobLevels || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.loadingFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadOrgData();
  }, [loadOrgData]);

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      // In a real app, this would call the API
      await new Promise(resolve => setTimeout(resolve, 500));
      setEditing(null);
      setIsNew(false);
      loadOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleNew = (type: 'dept' | 'position' | 'level') => {
    if (type === 'dept') {
      setEditing({ name: '', code: '', parentId: '', managerId: '', sortOrder: 0 });
    } else if (type === 'position') {
      setEditing({ name: '', code: '', departmentId: '' });
    } else {
      setEditing({ name: '', code: '', track: 'professional', level: 1, salaryMin: '', salaryMax: '' });
    }
    setIsNew(true);
  };

  const _handleEdit = (type: string, item: any) => {
    setEditing({ ...item, _type: type });
    setIsNew(false);
  };

  // Department Form
  const DepartmentForm = () => (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.department.name')} *</label>
        <input
          type="text"
          value={editing.name}
          onChange={e => setEditing({ ...editing, name: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.department.code')}</label>
        <input
          type="text"
          value={editing.code || ''}
          onChange={e => setEditing({ ...editing, code: e.target.value })}
          placeholder="e.g., TECH-FE"
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.department.parent')}</label>
        <select
          value={editing.parentId || ''}
          onChange={e => setEditing({ ...editing, parentId: e.target.value || null })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">{t('admin.org.department.noParent')}</option>
          {departments.filter(d => d.id !== editing.id).map(d => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>
    </div>
  );

  // Position Form
  const PositionForm = () => (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.position.name')} *</label>
        <input
          type="text"
          value={editing.name}
          onChange={e => setEditing({ ...editing, name: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.position.code')}</label>
        <input
          type="text"
          value={editing.code || ''}
          onChange={e => setEditing({ ...editing, code: e.target.value })}
          placeholder="e.g., FE-ENG"
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.position.department')}</label>
        <select
          value={editing.departmentId || ''}
          onChange={e => setEditing({ ...editing, departmentId: e.target.value || null })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="">{t('admin.org.position.general')}</option>
          {departments.filter(d => d.id !== editing.id).map(d => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>
    </div>
  );

  // Job Level Form
  const JobLevelForm = () => (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.name')} *</label>
        <input
          type="text"
          value={editing.name}
          onChange={e => setEditing({ ...editing, name: e.target.value })}
          placeholder="e.g., Senior Engineer"
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.code')} *</label>
        <input
          type="text"
          value={editing.code}
          onChange={e => setEditing({ ...editing, code: e.target.value })}
          placeholder="e.g., P6"
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.track')}</label>
        <select
          value={editing.track || 'professional'}
          onChange={e => setEditing({ ...editing, track: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="professional">{t('admin.org.jobLevel.professional')}</option>
          <option value="management">{t('admin.org.jobLevel.management')}</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.level')}</label>
        <input
          type="number"
          value={editing.level || 1}
          onChange={e => setEditing({ ...editing, level: parseInt(e.target.value) || 1 })}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.salaryMin')}</label>
          <input
            type="number"
            value={editing.salaryMin || ''}
            onChange={e => setEditing({ ...editing, salaryMin: parseInt(e.target.value) || null })}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">{t('admin.org.jobLevel.salaryMax')}</label>
          <input
            type="number"
            value={editing.salaryMax || ''}
            onChange={e => setEditing({ ...editing, salaryMax: parseInt(e.target.value) || null })}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
      </div>
    </div>
  );

  // Edit Modal
  if (editing) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-white border-b px-4 md:px-8 py-4">
          <div className="max-w-md mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => { setEditing(null); setIsNew(false); }} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
              <h1 className="text-lg font-bold text-slate-800">
                {isNew
                  ? editing._type === 'dept'
                    ? t('admin.org.department.add')
                    : editing._type === 'position'
                    ? t('admin.org.position.add')
                    : t('admin.org.jobLevel.add')
                  : t('common.edit')}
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
        <div className="max-w-md mx-auto p-4">
          {editing._type === 'dept' && <DepartmentForm />}
          {editing._type === 'position' && <PositionForm />}
          {editing._type === 'level' && <JobLevelForm />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b px-4 md:px-8 py-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-lg font-bold text-slate-800">{t('admin.org.title')}</h1>
          <p className="text-sm text-slate-500">
            {t('admin.org.subtitle', { departments: departments.length, positions: positions.length, levels: jobLevels.length })}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex gap-1">
            {TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  tab === t.key
                    ? 'border-indigo-600 text-indigo-600 font-medium'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 md:p-8">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-slate-500">{t('common.loading')}</div>
          </div>
        ) : error ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg">{error}</div>
        ) : (
          <>
            {/* Chart View */}
            {tab === 'chart' && (
              <div className="space-y-4">
                <div className="bg-white rounded-xl shadow-sm p-6">
                  <h3 className="font-semibold text-slate-800 mb-4">{t('admin.org.tabs.chart')}</h3>
                  {departments.length === 0 ? (
                    <p className="text-slate-500 text-sm">{t('admin.org.noData')}</p>
                  ) : (
                    <div className="space-y-2">
                      {departments.filter(d => !d.parentId).map(dept => (
                        <div key={dept.id} className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
                          <Building2 className="w-5 h-5 text-indigo-600" />
                          <span className="font-medium text-slate-800">{dept.name}</span>
                          {dept.code && <span className="text-xs text-slate-400">({dept.code})</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Departments Tab */}
            {tab === 'departments' && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    onClick={() => handleNew('dept')}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t('admin.org.department.add')}
                  </button>
                </div>
                {departments.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Building2 className="w-12 h-12 mx-auto mb-4" />
                    <p>{t('admin.org.noData')}</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.name')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.department.code')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.department.parent')}</th>
                          <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {departments.map(dept => {
                          const parent = departments.find(d => d.id === dept.parentId);
                          return (
                            <tr key={dept.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4 font-medium text-slate-800">{dept.name}</td>
                              <td className="px-6 py-4 text-slate-500 text-sm">{dept.code || '—'}</td>
                              <td className="px-6 py-4 text-slate-500 text-sm">{parent?.name || '—'}</td>
                              <td className="px-6 py-4 text-right">
                                <button
                                  onClick={() => _handleEdit('dept', dept)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Positions Tab */}
            {tab === 'positions' && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    onClick={() => handleNew('position')}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t('admin.org.position.add')}
                  </button>
                </div>
                {positions.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Briefcase className="w-12 h-12 mx-auto mb-4" />
                    <p>{t('admin.org.noData')}</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.name')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.position.code')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.position.department')}</th>
                          <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {positions.map(pos => {
                          const dept = departments.find(d => d.id === pos.departmentId);
                          return (
                            <tr key={pos.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4 font-medium text-slate-800">{pos.name}</td>
                              <td className="px-6 py-4 text-slate-500 text-sm">{pos.code || '—'}</td>
                              <td className="px-6 py-4 text-slate-500 text-sm">{dept?.name || t('admin.org.position.general')}</td>
                              <td className="px-6 py-4 text-right">
                                <button
                                  onClick={() => _handleEdit('position', pos)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Job Levels Tab */}
            {tab === 'job_levels' && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    onClick={() => handleNew('level')}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t('admin.org.jobLevel.add')}
                  </button>
                </div>
                {jobLevels.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Users className="w-12 h-12 mx-auto mb-4" />
                    <p>{t('admin.org.noData')}</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.name')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.jobLevel.code')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.jobLevel.track')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.jobLevel.level')}</th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('admin.org.jobLevel.salaryRange')}</th>
                          <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase">{t('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {jobLevels.map(level => (
                          <tr key={level.id} className="hover:bg-slate-50">
                            <td className="px-6 py-4 font-medium text-slate-800">{level.name}</td>
                            <td className="px-6 py-4 text-slate-500 text-sm">{level.code}</td>
                            <td className="px-6 py-4 text-slate-500 text-sm">
                              {level.track === 'management' ? t('admin.org.jobLevel.management') : t('admin.org.jobLevel.professional')}
                            </td>
                            <td className="px-6 py-4 text-slate-500 text-sm">{level.level}</td>
                            <td className="px-6 py-4 text-slate-500 text-sm">
                              {level.salaryMin && level.salaryMax
                                ? `${level.salaryMin.toLocaleString()} - ${level.salaryMax.toLocaleString()}`
                                : '—'}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => _handleEdit('level', level)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
