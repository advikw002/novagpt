import { useState } from "react";
import { useTheme, loadSettings, saveSettings, LANGUAGES, type Settings } from "../lib/theme";
import { Moon, Sun, Globe, Bell, BellOff, Check } from "lucide-react";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [saved, setSaved] = useState(false);

  function updateSettings(partial: Partial<Settings>) {
    const next = { ...settings, ...partial };
    setSettings(next);
    saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Settings</h1>
          {saved && (
            <span className="flex items-center gap-1 text-sm text-green-600">
              <Check size={16} />
              Saved
            </span>
          )}
        </div>

        {/* Appearance */}
        <div className="card mb-6 p-6">
          <h2 className="mb-4 text-lg font-semibold">Appearance</h2>
          <p className="mb-3 text-sm text-slate-500">Choose how NovaGPT looks to you</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setTheme("light")}
              className={`flex items-center gap-3 rounded-lg border p-4 transition-colors ${
                theme === "light"
                  ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
              }`}
            >
              <Sun size={20} className="text-amber-500" />
              <span className="text-sm font-medium">Light</span>
            </button>
            <button
              onClick={() => setTheme("dark")}
              className={`flex items-center gap-3 rounded-lg border p-4 transition-colors ${
                theme === "dark"
                  ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
              }`}
            >
              <Moon size={20} className="text-brand-500" />
              <span className="text-sm font-medium">Dark</span>
            </button>
          </div>
        </div>

        {/* Language */}
        <div className="card mb-6 p-6">
          <h2 className="mb-4 text-lg font-semibold">Language</h2>
          <p className="mb-3 text-sm text-slate-500">Select your preferred language</p>
          <div className="relative">
            <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as Settings["language"] })}
              className="input pl-9"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notifications */}
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-semibold">Notifications</h2>
          <p className="mb-3 text-sm text-slate-500">Get notified about new features and updates</p>
          <button
            onClick={() => updateSettings({ notifications: !settings.notifications })}
            className={`flex w-full items-center justify-between rounded-lg border p-4 transition-colors ${
              settings.notifications
                ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20"
                : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
            }`}
          >
            <div className="flex items-center gap-3">
              {settings.notifications ? (
                <Bell size={20} className="text-brand-600" />
              ) : (
                <BellOff size={20} className="text-slate-400" />
              )}
              <div className="text-left">
                <p className="text-sm font-medium">
                  {settings.notifications ? "Notifications enabled" : "Notifications disabled"}
                </p>
                <p className="text-xs text-slate-500">
                  {settings.notifications ? "You'll receive product updates" : "You won't receive updates"}
                </p>
              </div>
            </div>
            <div
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings.notifications ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-600"
              }`}
            >
              <div
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  settings.notifications ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
