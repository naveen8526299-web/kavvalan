import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Blocks, CheckCircle2, Send, Shield } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { ScamReport, ThreatIntelligenceResponse } from '../types';
import { RiskBadge } from '../components/RiskBadge';

export function ThreatsPage() {
  const { user } = useAuth();
  const [intel, setIntel] = useState<ThreatIntelligenceResponse | null>(null);
  const [reports, setReports] = useState<ScamReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [category, setCategory] = useState('kyc_phishing');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [indicatorType, setIndicatorType] = useState<'message' | 'url' | 'vpa' | 'qr' | 'phone'>('message');
  const [indicatorValue, setIndicatorValue] = useState('');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('high');

  const loadData = async () => {
    try {
      const [t, r] = await Promise.all([api.threats(), api.listReports()]);
      setIntel(t);
      setReports(r);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Could not load threat intelligence.');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const res = await api.submitReport({ category, title, description, indicator_type: indicatorType, indicator_value: indicatorValue, severity });
      setMsg(`Report #${res.id} submitted for review. Masked indicator: ${res.indicator_preview_masked}`);
      setTitle('');
      setDescription('');
      setIndicatorValue('');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not submit report.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Community Defence &amp; Registry Roadmap</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <Shield className="h-7 w-7 text-[#087E83]" /> Threat Intelligence
        </h1>
        <p className="mt-1 text-sm text-[var(--k-text-muted)]">
          Submit masked/hashed scam indicators. Demo reference entries are clearly separated from verified submissions.
        </p>
      </div>

      {error && <div className="rounded-xl border border-[#C94C50]/35 bg-[#C94C50]/10 px-4 py-3 text-xs text-[#9E2A2F] dark:text-red-200">{error}</div>}

      {intel && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['Total Reports', intel.summary.total_reports, 'text-[var(--k-text)]'],
            ['Verified Real Reports', intel.summary.verified_real_reports, 'text-[#23845B]'],
            ['Pending Review', intel.summary.pending_reports, 'text-[#D99A32]'],
            ['Demo Reference', intel.summary.demo_reference_reports, 'text-[#087E83]'],
          ].map(([label, val, cls]) => (
            <div key={String(label)} className="k-card p-4">
              <p className="text-xs text-[var(--k-text-muted)]">{label}</p>
              <p className={`mt-1 font-mono text-2xl font-bold ${cls}`}>{val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="k-card p-6 lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold text-[var(--k-text)]">Submit Suspicious Scam Report</h2>
          {!user ? (
            <div className="space-y-3 text-xs text-[var(--k-text-muted)]">
              <p>Sign in to submit reports for moderator review. Personal identifiers are masked automatically.</p>
              <Link to="/auth" className="k-btn-primary inline-flex items-center px-4 text-xs">Sign In to Report</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {msg && <div className="rounded-lg border border-[#23845B]/30 bg-[#23845B]/10 p-2.5 text-xs text-[#1B6B49] dark:text-[#6EE0AE]">{msg}</div>}
              <input type="text" required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short title (e.g., Fake PAN update SMS)" className="k-input w-full px-3 py-2 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="k-input px-3 py-2 text-xs">
                  <option value="kyc_phishing">KYC Phishing</option>
                  <option value="refund_deception">Refund Deception</option>
                  <option value="utility_scam">Utility Scam</option>
                  <option value="remote_access">Remote Access</option>
                  <option value="payment_deception">Payment Trick</option>
                </select>
                <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="k-input px-3 py-2 text-xs">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <select value={indicatorType} onChange={(e) => setIndicatorType(e.target.value as any)} className="k-input w-full px-3 py-2 text-xs">
                <option value="message">Message Pattern</option>
                <option value="url">URL</option>
                <option value="vpa">UPI ID (hashed &amp; masked)</option>
                <option value="qr">QR Payload</option>
                <option value="phone">Phone Number (hashed &amp; masked)</option>
              </select>
              <input type="text" required minLength={3} value={indicatorValue} onChange={(e) => setIndicatorValue(e.target.value)} placeholder="Indicator value (stored hashed & masked)" className="k-input w-full px-3 py-2 font-mono text-xs" />
              <textarea rows={3} required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what happened (no PIN/OTP)" className="k-input w-full p-3 text-xs" />
              <button type="submit" className="k-btn-primary flex w-full items-center justify-center gap-2 text-xs">
                <Send className="h-3.5 w-3.5" /> Submit Report
              </button>
            </form>
          )}
        </div>

        <div className="k-card p-6 lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-[var(--k-text)]">Submitted &amp; Reference Reports ({reports.length})</h2>
          <div className="max-h-[440px] space-y-3 overflow-y-auto pr-1">
            {reports.map((r) => (
              <div key={r.id} className="k-card-muted p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--k-text)]">{r.title}</span>
                  <div className="flex items-center gap-1.5">
                    {r.is_demo && <span className="rounded-full bg-[#087E83]/12 px-2 py-0.5 text-[10px] font-semibold text-[#087E83]">DEMO</span>}
                    <RiskBadge level={r.status} />
                    <RiskBadge level={r.severity} />
                  </div>
                </div>
                <p className="text-[var(--k-text-muted)]">{r.description_sanitized}</p>
                <p className="font-mono text-[10px] text-[var(--k-text-muted)]">Indicator: {r.indicator_preview_masked}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {intel && (
        <div className="k-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
                <Blocks className="h-5 w-5 text-[#087E83]" /> Simulated Hash-Chain Registry (Future Blockchain Scope)
              </h2>
              <p className="mt-0.5 text-xs text-[var(--k-text-muted)]">{intel.blockchain_registry.note}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#D99A32]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#8F600B] dark:text-[#F5C569]">
                SIMULATED MOCK CHAIN
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#23845B]/12 px-3 py-1 text-[11px] font-semibold text-[#1B6B49] dark:text-[#6EE0AE]">
                <CheckCircle2 className="h-3.5 w-3.5" /> {intel.blockchain_registry.chain_intact ? 'Chain Intact' : 'Broken Link'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--k-border)] text-[var(--k-text-muted)]">
                <tr>
                  <th className="py-2 pr-3">Block</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Fingerprint SHA-256</th>
                  <th className="py-2 pr-3">Chain Hash</th>
                  <th className="py-2">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--k-border)] font-mono">
                {intel.fingerprints.map((fp) => (
                  <tr key={fp.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#087E83]">#{fp.block_index}</td>
                    <td className="py-2.5 pr-3 font-sans text-[var(--k-text)]">{fp.category}</td>
                    <td className="py-2.5 pr-3 text-[var(--k-text-muted)]">{fp.fingerprint_hash.slice(0, 18)}…</td>
                    <td className="py-2.5 pr-3 text-[#23845B] dark:text-[#6EE0AE]">{fp.tx_hash.slice(0, 18)}…</td>
                    <td className="py-2.5 font-sans text-[11px] text-[var(--k-text-muted)]">
                      {fp.is_demo ? 'Demo' : fp.is_verified ? 'Verified' : 'Recorded'} · {fp.chain_mode}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
