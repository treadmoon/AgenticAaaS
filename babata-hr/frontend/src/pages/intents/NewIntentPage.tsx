import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, PolicyResult } from '../../lib/api';
import { ArrowLeft, AlertTriangle, CheckCircle } from 'lucide-react';

export function NewIntentPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    type: 'ASSIGN' as 'ASSIGN' | 'TRANSFER' | 'TERMINATE' | 'UPDATE_COMP',
    actorId: '',
    positionId: '',
    reason: '',
    exitType: 'voluntary' as 'voluntary' | 'involuntary' | 'retirement',
    createdById: '',
  });
  const [policyResults, setPolicyResults] = useState<PolicyResult[]>([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPolicyResults([]);
    setIsSubmitting(true);

    try {
      const res = await api.createIntent({
        type: formData.type,
        actorId: formData.actorId,
        positionId: formData.positionId || undefined,
        reason: formData.reason || undefined,
        exitType: formData.type === 'TERMINATE' ? formData.exitType : undefined,
        createdById: formData.createdById,
      });

      if (res.policies && res.policies.length > 0) {
        setPolicyResults(res.policies);
        if (res.policies.some((p) => p.blocked)) {
          return;
        }
      }

      navigate('/intents');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.saveFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <button
        onClick={() => navigate('/intents')}
        className="flex items-center gap-2 text-slate-600 hover:text-slate-800 mb-6"
      >
        <ArrowLeft size={20} />
        {t('common.back')} to {t('intents.title')}
      </button>

      <div className="max-w-2xl">
        <h2 className="text-2xl font-bold text-slate-800 mb-6">{t('intents.createIntent')}</h2>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4">{error}</div>
        )}

        {policyResults.length > 0 && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">{t('intents.policyResults')}</h3>
            <div className="space-y-3">
              {policyResults.map((result, i) => (
                <div
                  key={i}
                  className={`p-4 rounded-lg flex items-start gap-3 ${
                    result.blocked
                      ? 'bg-red-50 border border-red-200'
                      : result.passed
                      ? 'bg-green-50 border border-green-200'
                      : 'bg-yellow-50 border border-yellow-200'
                  }`}
                >
                  {result.blocked ? (
                    <AlertTriangle className="text-red-500 mt-0.5" size={20} />
                  ) : (
                    <CheckCircle className="text-green-500 mt-0.5" size={20} />
                  )}
                  <div>
                    <div className="font-medium">{result.policy}</div>
                    <div className="text-sm text-slate-600">{result.reason}</div>
                    {result.blocked && (
                      <div className="text-sm text-red-600 mt-1 font-medium">
                        {t('intents.policyBlocked')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.intentType')}</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as typeof formData.type })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="ASSIGN">{t('intents.intentType.ASSIGN')}</option>
              <option value="TRANSFER">{t('intents.intentType.TRANSFER')}</option>
              <option value="TERMINATE">{t('intents.intentType.TERMINATE')}</option>
              <option value="UPDATE_COMP">{t('intents.intentType.UPDATE_COMP')}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.actorId')}</label>
            <input
              type="text"
              value={formData.actorId}
              onChange={(e) => setFormData({ ...formData, actorId: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
              placeholder="UUID of the actor"
              required
            />
          </div>

          {formData.type !== 'TERMINATE' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.positionId')}</label>
              <input
                type="text"
                value={formData.positionId}
                onChange={(e) => setFormData({ ...formData, positionId: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                placeholder="UUID of the position"
              />
            </div>
          )}

          {formData.type === 'TERMINATE' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.exitType')}</label>
              <select
                value={formData.exitType}
                onChange={(e) => setFormData({ ...formData, exitType: e.target.value as typeof formData.exitType })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="voluntary">{t('intents.exitType.voluntary')}</option>
                <option value="involuntary">{t('intents.exitType.involuntary')}</option>
                <option value="retirement">{t('intents.exitType.retirement')}</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.reason')}</label>
            <textarea
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              rows={3}
              placeholder={t('intents.form.reasonPlaceholder')}
              maxLength={500}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('intents.form.createdBy')}</label>
            <input
              type="text"
              value={formData.createdById}
              onChange={(e) => setFormData({ ...formData, createdById: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
              placeholder="UUID of the creator"
              required
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => navigate('/intents')}
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? t('intents.form.creating') : t('common.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
