import React, { createContext, useContext, useState } from 'react';
import { UI_COPY } from '../i18n/copy';
import { Language } from '../types';

interface LanguageContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const ORDER: Language[] = ['en', 'ta', 'tanglish'];

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('kaaval_lang');
    return saved === 'ta' || saved === 'tanglish' ? saved : 'en';
  });

  const setLang = (l: Language) => {
    setLangState(l);
    localStorage.setItem('kaaval_lang', l);
  };

  const toggleLang = () => {
    const next = ORDER[(ORDER.indexOf(lang) + 1) % ORDER.length];
    setLang(next);
  };

  const t = (key: string) => UI_COPY[lang][key] ?? UI_COPY.en[key] ?? key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
