import React from 'react';
import { Accessibility, Languages, Moon, Settings, Sun, Volume2, WifiOff } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useTheme } from '../hooks/useTheme';

export function SettingsPage() {
  const { lang, setLang } = useLanguage();
  const {
    theme,
    setTheme,
    largeText,
    setLargeText,
    voiceAutoRead,
    setVoiceAutoRead,
    processingPref,
    setProcessingPref,
  } = useTheme();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Preferences</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <Settings className="h-7 w-7 text-[#087E83]" />
          Settings &amp; Accessibility
        </h1>
        <p className="mt-1 text-sm text-[var(--k-text-muted)]">
          Customise language, light/dark appearance, elderly-friendly text size, voice assistance, and default privacy mode.
        </p>
      </div>

      {/* Language */}
      <div className="k-card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
          <Languages className="h-5 w-5 text-[#087E83]" /> Language
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {[
            { code: 'en' as const, label: 'English', sub: 'Clear everyday English' },
            { code: 'ta' as const, label: 'தமிழ் (Tamil)', sub: 'எளிய தமிழ் விளக்கங்கள்' },
            { code: 'tanglish' as const, label: 'Tanglish', sub: 'Tamil written in English' },
          ].map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLang(opt.code)}
              className={`min-h-[60px] rounded-xl border p-3.5 text-left transition ${
                lang === opt.code
                  ? 'border-[#087E83] bg-[#087E83]/10 text-[#087E83] dark:text-[#62D4C8]'
                  : 'border-[var(--k-border)] bg-[var(--k-surface-muted)] text-[var(--k-text)]'
              }`}
            >
              <p className="text-sm font-bold">{opt.label}</p>
              <p className="text-xs text-[var(--k-text-muted)]">{opt.sub}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Theme */}
      <div className="k-card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
          {theme === 'light' ? <Sun className="h-5 w-5 text-[#D99A32]" /> : <Moon className="h-5 w-5 text-[#62D4C8]" />}
          Appearance
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`min-h-[52px] rounded-xl border px-4 py-3 text-sm font-semibold ${
              theme === 'light' ? 'border-[#087E83] bg-[#087E83]/10 text-[#087E83]' : 'border-[var(--k-border)] text-[var(--k-text)]'
            }`}
          >
            Light Mode (Default)
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`min-h-[52px] rounded-xl border px-4 py-3 text-sm font-semibold ${
              theme === 'dark' ? 'border-[#62D4C8] bg-[#62D4C8]/12 text-[#62D4C8]' : 'border-[var(--k-border)] text-[var(--k-text)]'
            }`}
          >
            Dark Mode
          </button>
        </div>
      </div>

      {/* Elderly Accessibility & Voice */}
      <div className="k-card p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
          <Accessibility className="h-5 w-5 text-[#087E83]" /> Accessibility &amp; Voice Guardian
        </h2>
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[var(--k-surface-muted)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--k-text)]">Large Text &amp; Buttons (Elderly Mode)</p>
            <p className="text-xs text-[var(--k-text-muted)]">Increases font scale and touch target sizes for easier reading.</p>
          </div>
          <input
            type="checkbox"
            checked={largeText}
            onChange={(e) => setLargeText(e.target.checked)}
            className="h-5 w-5 accent-[#087E83]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[var(--k-surface-muted)] p-4">
          <div className="flex items-start gap-2">
            <Volume2 className="mt-0.5 h-4 w-4 text-[#087E83]" />
            <div>
              <p className="text-sm font-semibold text-[var(--k-text)]">Auto-read Explanations Aloud</p>
              <p className="text-xs text-[var(--k-text-muted)]">Automatically speaks analysis warnings in your selected language.</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={voiceAutoRead}
            onChange={(e) => setVoiceAutoRead(e.target.checked)}
            className="h-5 w-5 accent-[#087E83]"
          />
        </label>
      </div>

      {/* Default Processing Mode */}
      <div className="k-card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
          <WifiOff className="h-5 w-5 text-[#23845B]" /> Default Scan Privacy Mode
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {[
            { id: 'auto' as const, label: 'Auto (Recommended)', sub: 'Backend online, offline fallback' },
            { id: 'offline' as const, label: 'Always Offline', sub: '100% local in browser' },
            { id: 'online' as const, label: 'Always Online', sub: 'Full history & TF-IDF match' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setProcessingPref(m.id)}
              className={`min-h-[60px] rounded-xl border p-3.5 text-left text-xs ${
                processingPref === m.id
                  ? 'border-[#087E83] bg-[#087E83]/10 text-[#087E83] dark:text-[#62D4C8]'
                  : 'border-[var(--k-border)] bg-[var(--k-surface-muted)] text-[var(--k-text)]'
              }`}
            >
              <p className="text-sm font-bold">{m.label}</p>
              <p className="text-[var(--k-text-muted)]">{m.sub}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
