import { useTranslation } from 'react-i18next';

export function LanguageSwitch() {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'zh' : 'en';
    i18n.changeLanguage(newLang);
    localStorage.setItem('language', newLang);
  };

  return (
    <button
      onClick={toggleLanguage}
      className="px-3 py-1 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
    >
      {i18n.language === 'en' ? '中文' : 'EN'}
    </button>
  );
}
