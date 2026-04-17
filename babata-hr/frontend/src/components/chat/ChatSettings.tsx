import { useState, useEffect } from 'react';
import { X, Moon, Sun, Monitor, Bell, Globe } from 'lucide-react';

type Theme = 'light' | 'dark' | 'system';

interface ChatSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChatSettings({ isOpen, onClose }: ChatSettingsProps) {
  const [theme, setTheme] = useState<Theme>('system');
  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState('en');
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    // Load from localStorage
    const savedTheme = localStorage.getItem('chat-theme') as Theme | null;
    const savedNotifications = localStorage.getItem('chat-notifications');
    const savedLanguage = localStorage.getItem('chat-language');
    const savedSound = localStorage.getItem('chat-sound');

    if (savedTheme) setTheme(savedTheme);
    if (savedNotifications !== null) setNotifications(savedNotifications === 'true');
    if (savedLanguage) setLanguage(savedLanguage);
    if (savedSound !== null) setSoundEnabled(savedSound === 'true');
  }, []);

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('chat-theme', newTheme);

    // Apply theme
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (newTheme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  };

  const handleNotificationsChange = (enabled: boolean) => {
    setNotifications(enabled);
    localStorage.setItem('chat-notifications', String(enabled));
  };

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    localStorage.setItem('chat-language', lang);
  };

  const handleSoundChange = (enabled: boolean) => {
    setSoundEnabled(enabled);
    localStorage.setItem('chat-sound', String(enabled));
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Chat Settings</h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Theme */}
          <div>
            <h3 className="text-sm font-medium text-slate-900 mb-3">Appearance</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'light', icon: Sun, label: 'Light' },
                { value: 'dark', icon: Moon, label: 'Dark' },
                { value: 'system', icon: Monitor, label: 'System' }
              ].map(({ value, icon: Icon, label }) => (
                <button
                  key={value}
                  onClick={() => handleThemeChange(value as Theme)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-colors ${
                    theme === value
                      ? 'border-blue-600 bg-blue-50 text-blue-600'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div>
            <h3 className="text-sm font-medium text-slate-900 mb-3">Language</h3>
            <div className="flex gap-2">
              <button
                onClick={() => handleLanguageChange('en')}
                className={`flex-1 px-4 py-2 rounded-lg border-2 text-sm font-medium transition-colors ${
                  language === 'en'
                    ? 'border-blue-600 bg-blue-50 text-blue-600'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                English
              </button>
              <button
                onClick={() => handleLanguageChange('zh')}
                className={`flex-1 px-4 py-2 rounded-lg border-2 text-sm font-medium transition-colors ${
                  language === 'zh'
                    ? 'border-blue-600 bg-blue-50 text-blue-600'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                中文
              </button>
            </div>
          </div>

          {/* Notifications */}
          <div>
            <h3 className="text-sm font-medium text-slate-900 mb-3">Notifications</h3>
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-700">Push Notifications</p>
                  <p className="text-xs text-slate-500">Get notified about important updates</p>
                </div>
              </div>
              <button
                onClick={() => handleNotificationsChange(!notifications)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  notifications ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                    notifications ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          </div>

          {/* Sound */}
          <div>
            <h3 className="text-sm font-medium text-slate-900 mb-3">Sound</h3>
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 flex items-center justify-center">
                  <span className="text-slate-400 text-sm">🔔</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700">Sound Effects</p>
                  <p className="text-xs text-slate-500">Play sounds for new messages</p>
                </div>
              </div>
              <button
                onClick={() => handleSoundChange(!soundEnabled)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  soundEnabled ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                    soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          </div>

          {/* Data */}
          <div>
            <h3 className="text-sm font-medium text-slate-900 mb-3">Data</h3>
            <div className="space-y-2">
              <button className="w-full px-4 py-2 text-sm text-left text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
                Export Chat History
              </button>
              <button className="w-full px-4 py-2 text-sm text-left text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                Clear All Chat History
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
