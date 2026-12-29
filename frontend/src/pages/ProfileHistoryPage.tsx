import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, History, Save } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { api } from '../services/api';
import { ScanSummary } from '../types';
import { RiskBadge } from '../components/RiskBadge';

export function ProfileHistoryPage() {
  const { user, refreshUser } = useAuth();
  const { setLang } = useLanguage();
  const [history, setHistory] = useState<ScanSummary[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [langPref, setLangPref] = useState<'en' | 'ta'>(user?.language_preference || 'en');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setLangPref(user.language_preference);
    }
  }, [user]);

  const loadHistory = async () => {
    if (!user) return;
    try {
      const items = await api.scanHistory({
        scan_type: typeFilter || undefined,
        risk_level: riskFilter || undefined,
        saved_only: savedOnly,
      });
      setHistory(items);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [user, typeFilter, riskFilter, savedOnly]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await api.updateProfile({ full_name: fullName, language_preference: langPref });
      setLang(langPref);
      await refreshUser();
      setProfileMsg('Profile preferences updated.');
    } catch (err: any) {
      setProfileMsg(err?.message || 'Update failed.');
    }
  };

  const handleToggleSave = async (id: number) => {
    try {
      await api.toggleSaveScan(id);
      await loadHistory();
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <div className="k-card p-8 text-center space-y-4">
        <History className="mx-auto h-10 w-10 text-[#087E83]" />
        <h1 className="text-2xl font-extrabold text-[#101D35] dark:text-white">Scan History &amp; Profile</h1>
        <p className="text-sm text-[var(--k-text-muted)]">Sign in to view previous scans, bookmarks, and profile settings.</p>
        <Link to="/auth" className="k-btn-primary inline-flex items-center px-6 text-sm">
          Sign In / Register
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Account &amp; Audit</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <History className="h-7 w-7 text-[#087E83]" />
          Scan History &amp; Profile
        </h1>
      </div>

      <form onSubmit={handleSaveProfile} className="k-card grid grid-cols-1 items-end gap-4 p-6 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="p-name" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Full Name</label>
          <input id="p-name" type="text" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="k-input w-full px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label htmlFor="p-lang" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Default Language</label>
          <select id="p-lang" value={langPref} onChange={(e) => setLangPref(e.target.value as 'en' | 'ta')} className="k-input w-full px-3 py-2.5 text-sm">
            <option value="en">English</option>
            <option value="ta">தமிழ் (Tamil)</option>
          </select>
        </div>
        <button type="submit" className="k-btn-primary inline-flex items-center justify-center gap-2 px-4 text-sm">
          <Save className="h-4 w-4" /> Save
        </button>
        {profileMsg && <p className="sm:col-span-4 text-xs font-medium text-[#23845B]">{profileMsg}</p>}
      </form>

      <div className="k-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--k-text)]">Previous Scans ({history.length})</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="k-input px-2.5 py-1.5">
              <option value="">All Types</option>
              <option value="message">Message</option>
              <option value="url">URL</option>
              <option value="qr">QR</option>
            </select>
            <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="k-input px-2.5 py-1.5">
              <option value="">All Risks</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[var(--k-text)]">
              <input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} className="accent-[#087E83]" />
              Saved only
            </label>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[var(--k-text-muted)]">No scans match the current filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--k-border)] text-[var(--k-text-muted)]">
                <tr>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Redacted Preview</th>
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2 pr-3">Risk</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--k-border)]">
                {history.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-3 font-mono font-semibold uppercase text-[#087E83]">{s.scan_type}</td>
                    <td className="max-w-[200px] truncate py-3 pr-2 text-[var(--k-text)]">
                      {s.sanitized_preview}
                      {s.is_demo && <span className="ml-1.5 rounded bg-[#D99A32]/15 px-1.5 py-0.5 text-[10px] text-[#8F600B] dark:text-[#F5C569]">Demo</span>}
                    </td>
                    <td className="py-3 pr-2 font-mono font-semibold text-[var(--k-text)]">{s.risk_score}</td>
                    <td className="py-3 pr-2"><RiskBadge level={s.risk_level} /></td>
                    <td className="whitespace-nowrap py-3 pr-2 text-[var(--k-text-muted)]">{new Date(s.created_at).toLocaleDateString()}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleSave(s.id)}
                        aria-label="Toggle bookmark"
                        className={`rounded-lg border p-1.5 ${
                          s.is_saved
                            ? 'border-[#087E83] bg-[#087E83]/10 text-[#087E83]'
                            : 'border-[var(--k-border)] text-[var(--k-text-muted)] hover:text-[#087E83]'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${s.is_saved ? 'fill-[#087E83]' : ''}`} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
