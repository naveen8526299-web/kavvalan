import React, { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, Volume2 } from 'lucide-react';
import { SAFETY_LESSONS } from '../i18n/copy';
import { speakExplanation } from '../services/voiceGuardian';
import { useLanguage } from '../hooks/useLanguage';

export function LearnSafetyPage() {
  const { lang } = useLanguage();
  const [openId, setOpenId] = useState<string>(SAFETY_LESSONS[0].id);
  const [quizAnswer, setQuizAnswer] = useState<'a' | 'b' | null>(null);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Scam Awareness Academy</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <BookOpen className="h-7 w-7 text-[#087E83]" />
          Learn Payment Safety
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--k-text-muted)]">
          Simple Tamil and English lessons designed for elderly users, first-time UPI users, and families.
        </p>
      </div>

      {/* Interactive Spot-the-Scam Quick Check */}
      <div className="k-card border-l-4 border-l-[#087E83] p-6 space-y-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#087E83]">Quick Interactive Check</p>
        <p className="text-base font-bold text-[var(--k-text)]">
          Someone buys your old chair online and sends a QR code saying "Scan and enter your UPI PIN to receive ₹3,000." What happens if you do it?
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setQuizAnswer('a')}
            className={`min-h-[48px] rounded-xl border p-3.5 text-left text-sm font-medium transition ${
              quizAnswer === 'a'
                ? 'border-[#C94C50] bg-[#C94C50]/10 text-[#9E2A2F] dark:text-red-200'
                : 'border-[var(--k-border)] bg-[var(--k-surface-muted)] hover:border-[#087E83]'
            }`}
          >
            A) ₹3,000 will be credited to my account.
          </button>
          <button
            type="button"
            onClick={() => setQuizAnswer('b')}
            className={`min-h-[48px] rounded-xl border p-3.5 text-left text-sm font-medium transition ${
              quizAnswer === 'b'
                ? 'border-[#23845B] bg-[#23845B]/12 text-[#1B6B49] dark:text-[#6EE0AE]'
                : 'border-[var(--k-border)] bg-[var(--k-surface-muted)] hover:border-[#087E83]'
            }`}
          >
            B) ₹3,000 will be deducted from my account.
          </button>
        </div>
        {quizAnswer === 'b' && (
          <p className="flex items-start gap-2 rounded-xl bg-[#23845B]/10 p-3 text-xs font-medium text-[#1B6B49] dark:text-[#6EE0AE]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            Correct! Scanning a QR and entering your UPI PIN ALWAYS sends money out — never receives it.
          </p>
        )}
        {quizAnswer === 'a' && (
          <p className="flex items-start gap-2 rounded-xl bg-[#C94C50]/10 p-3 text-xs font-medium text-[#9E2A2F] dark:text-red-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Be careful! That is a classic QR scam. You never need to scan a QR or enter your UPI PIN to receive money.
          </p>
        )}
      </div>

      {/* 9 Education Topics */}
      <div className="space-y-3">
        {SAFETY_LESSONS.map((lesson) => {
          const isOpen = openId === lesson.id;
          return (
            <div key={lesson.id} className="k-card overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? '' : lesson.id)}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[var(--k-surface-muted)]/60"
              >
                <div>
                  <h2 className="text-base font-bold text-[var(--k-text)]">{lesson.titleEn}</h2>
                  <p className="lang-tamil text-xs text-[#087E83] dark:text-[#62D4C8]">{lesson.titleTa}</p>
                </div>
                {isOpen ? <ChevronUp className="h-5 w-5 shrink-0 text-[var(--k-text-muted)]" /> : <ChevronDown className="h-5 w-5 shrink-0 text-[var(--k-text-muted)]" />}
              </button>

              {isOpen && (
                <div className="border-t border-[var(--k-border)] p-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--k-text-muted)]">What is the scam?</p>
                      <p className="text-sm text-[var(--k-text)]">{lesson.whatEn}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--k-text-muted)]">How does it work?</p>
                      <p className="text-sm text-[var(--k-text)]">{lesson.howEn}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--k-border)] bg-[var(--k-surface-muted)] p-3.5 font-mono text-xs text-[var(--k-text)]">
                    Example: {lesson.example}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                    <div className="rounded-xl bg-[#D99A32]/10 p-4 space-y-1.5">
                      <p className="font-bold text-[#8F600B] dark:text-[#F5C569]">Warning Signs</p>
                      <ul className="space-y-1 text-[var(--k-text)]">{lesson.signsEn.map((s) => <li key={s}>• {s}</li>)}</ul>
                    </div>
                    <div className="rounded-xl bg-[#C94C50]/10 p-4 space-y-1.5">
                      <p className="font-bold text-[#9E2A2F] dark:text-red-300">What to Avoid</p>
                      <ul className="space-y-1 text-[var(--k-text)]">{lesson.avoidEn.map((s) => <li key={s}>• {s}</li>)}</ul>
                    </div>
                    <div className="rounded-xl bg-[#23845B]/10 p-4 space-y-1.5">
                      <p className="font-bold text-[#1B6B49] dark:text-[#6EE0AE]">What to Do</p>
                      <ul className="space-y-1 text-[var(--k-text)]">{lesson.doEn.map((s) => <li key={s}>• {s}</li>)}</ul>
                    </div>
                  </div>

                  <div className="lang-tamil flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#087E83]/25 bg-[#087E83]/6 p-4">
                    <div className="max-w-2xl space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#087E83] dark:text-[#62D4C8]">
                        தமிழ் விளக்கம் (Tamil Explanation)
                      </p>
                      <p className="text-sm text-[var(--k-text)]">{lesson.explanationTa}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakExplanation(lang === 'ta' ? lesson.explanationTa : lesson.whatEn, lang)}
                      className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#087E83]" /> Listen
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
