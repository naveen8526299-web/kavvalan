import React, { useState } from 'react';
import { Link2, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { AnalysisResult } from '../types';
import { AnalysisResultPanel } from '../components/AnalysisResultPanel';

const DEMO_URLS = [
  { label: 'Fake SBI KYC Link', url: 'http://sbi-kyc-verify-alert.xyz/update' },
  { label: 'Raw IP Login', url: 'http://192.168.10.55/upi-login' },
  { label: 'Shortened URL', url: 'https://bit.ly/3refund-claim' },
  { label: 'Official HDFC Bank', url: 'https://www.hdfcbank.com/' },
];

export function UrlScannerPage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const runAnalysis = async (urlOverride?: string, isDemo = false) => {
    const target = (urlOverride ?? url).trim();
    if (target.length < 4) {
      setError('Please enter a URL to inspect.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeUrl({ url: target, is_demo: isDemo });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'URL analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">SSRF-Safe Static Inspection</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <Link2 className="h-7 w-7 text-cyan-400" />
          URL Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          KAAVAL inspects URL structure locally without ever visiting suspicious links or exposing the server to SSRF.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-xs text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        <span>Safe Analysis Mode: Submitted URLs are never fetched, resolved, or opened by KAAVAL.</span>
      </div>

      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {DEMO_URLS.map((d) => (
            <button
              key={d.label}
              type="button"
              onClick={() => {
                setUrl(d.url);
                void runAnalysis(d.url, true);
              }}
              className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/45 hover:bg-cyan-400/10"
            >
              Demo: {d.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAnalysis();
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/verify"
            className="flex-1 rounded-xl border border-white/12 bg-[#070D1C] px-4 py-3 font-mono text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Inspecting...' : 'Inspect URL'}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
      </div>

      {result && (
        <>
          <div className="glass-panel rounded-2xl p-5 grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
            <div>
              <p className="text-slate-400">Hostname</p>
              <p className="mt-1 truncate font-mono text-white">{result.metadata.hostname || '—'}</p>
            </div>
            <div>
              <p className="text-slate-400">Protocol</p>
              <p className={`mt-1 font-mono font-semibold ${result.metadata.is_https ? 'text-emerald-300' : 'text-amber-300'}`}>
                {(result.metadata.scheme || '—').toUpperCase()}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Raw IP Host</p>
              <p className="mt-1 font-mono text-white">{result.metadata.is_ip_address ? 'Yes' : 'No'}</p>
            </div>
            <div>
              <p className="text-slate-400">Official Brand Match</p>
              <p className="mt-1 font-mono text-cyan-300">{result.metadata.matched_official_brand || 'None'}</p>
            </div>
          </div>
          <AnalysisResultPanel result={result} />
        </>
      )}
    </div>
  );
}
