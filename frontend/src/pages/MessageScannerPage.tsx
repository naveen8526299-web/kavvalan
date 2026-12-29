import React, { useState } from 'react';
import { ClipboardPaste, Eraser, Loader2, MessageSquareWarning, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { AnalysisResult } from '../types';
import { DEMO_SCENARIOS } from '../i18n/copy';
import { AnalysisResultPanel } from '../components/AnalysisResultPanel';
import { useLanguage } from '../hooks/useLanguage';

export function MessageScannerPage() {
  const { lang } = useLanguage();
  const [message, setMessage] = useState('');
  const [sender, setSender] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setMessage(text.slice(0, 5000));
        setIsDemo(false);
      }
    } catch {
      setError('Clipboard access was blocked by the browser. Please paste using Ctrl+V / Cmd+V.');
    }
  };

  const handleClear = () => {
    setMessage('');
    setSender('');
    setResult(null);
    setError(null);
    setIsDemo(false);
  };

  const runAnalysis = async (textOverride?: string, senderOverride?: string, demoFlag = isDemo) => {
    const content = (textOverride ?? message).trim();
    if (content.length < 3) {
      setError('Please enter at least 3 characters to analyse.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeMessage({
        message: content,
        sender: senderOverride ?? sender,
        is_demo: demoFlag,
        use_ai_explanation: useAi,
      });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemo = (scenario: (typeof DEMO_SCENARIOS)[number]) => {
    setMessage(scenario.message);
    setSender(scenario.sender);
    setIsDemo(true);
    setResult(null);
    void runAnalysis(scenario.message, scenario.sender, true);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">Step 1 · Message Inspection</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <MessageSquareWarning className="h-7 w-7 text-cyan-400" />
          Message Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Paste a suspicious SMS, WhatsApp message, bank alert, or payment request. Do NOT paste your real UPI PIN or OTP.
        </p>
      </div>

      {/* Demo Mode Instant Chips */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Demo Mode — Try Sample Scenarios Instantly (clearly labeled, not real incidents)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleLoadDemo(sc)}
              className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/45 hover:bg-cyan-400/10"
            >
              {lang === 'ta' ? sc.labelTa : sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Input Card */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-300">Suspicious Message Text</label>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-400/40"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:border-red-400/40 hover:text-red-200"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          rows={5}
          maxLength={5000}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setIsDemo(false);
          }}
          placeholder="Example: Your bank account will be blocked today. Enter your UPI PIN immediately to receive your refund."
          className="w-full rounded-xl border border-white/12 bg-[#070D1C] p-4 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="Optional sender ID / header"
              className="w-60 max-w-full rounded-lg border border-white/10 bg-[#070D1C] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400">
              <input
                type="checkbox"
                checked={useAi}
                onChange={(e) => setUseAi(e.target.checked)}
                className="rounded border-white/20 bg-slate-900 text-cyan-400"
              />
              Use optional Gemini phrasing (falls back to rules)
            </label>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-500">{message.length} / 5000</span>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAnalysis()}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Analysing...' : 'Analyse Message'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
      </div>

      {result && <AnalysisResultPanel result={result} />}
    </div>
  );
}
