import React, { createContext, useContext, useEffect, useState } from 'react';
import { ProcessingPreference, ThemeMode } from '../types';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  largeText: boolean;
  setLargeText: (v: boolean) => void;
  voiceAutoRead: boolean;
  setVoiceAutoRead: (v: boolean) => void;
  processingPref: ProcessingPreference;
  setProcessingPref: (p: ProcessingPreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() =>
    localStorage.getItem('kaaval_theme') === 'dark' ? 'dark' : 'light',
  );
  const [largeText, setLargeTextState] = useState<boolean>(
    () => localStorage.getItem('kaaval_large_text') === 'true',
  );
  const [voiceAutoRead, setVoiceAutoReadState] = useState<boolean>(
    () => localStorage.getItem('kaaval_voice_auto') === 'true',
  );
  const [processingPref, setProcessingPrefState] = useState<ProcessingPreference>(() => {
    const v = localStorage.getItem('kaaval_processing_pref');
    return v === 'offline' || v === 'online' ? v : 'auto';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('kaaval_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (largeText) root.classList.add('a11y-large');
    else root.classList.remove('a11y-large');
    localStorage.setItem('kaaval_large_text', String(largeText));
  }, [largeText]);

  const setTheme = (t: ThemeMode) => setThemeState(t);
  const toggleTheme = () => setThemeState((p) => (p === 'light' ? 'dark' : 'light'));
  const setLargeText = (v: boolean) => setLargeTextState(v);
  const setVoiceAutoRead = (v: boolean) => {
    setVoiceAutoReadState(v);
    localStorage.setItem('kaaval_voice_auto', String(v));
  };
  const setProcessingPref = (p: ProcessingPreference) => {
    setProcessingPrefState(p);
    localStorage.setItem('kaaval_processing_pref', p);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        largeText,
        setLargeText,
        voiceAutoRead,
        setVoiceAutoRead,
        processingPref,
        setProcessingPref,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
