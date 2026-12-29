import React, { useEffect, useState } from 'react';
import { GitCompareArrows, Loader2, Search } from 'lucide-react';
import { api } from '../services/api';
import { Campaign, CampaignMatch } from '../types';

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [queryText, setQueryText] = useState('');
  const [matches, setMatches] = useState<CampaignMatch[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.campaigns().then(setCampaigns).catch((err) => setError(err?.message || 'Could not load campaigns.'));
  }, []);

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim().length < 10) {
      setError('Enter at least 10 characters to compare.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeMessage({ message: queryText, is_demo: true });
      setMatches(res.campaign_matches || []);
    } catch (err: any) {
      setError(err?.message || 'Similarity comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">TF-IDF &amp; Cosine Similarity</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <GitCompareArrows className="h-7 w-7 text-[#087E83]" /> Campaign Fingerprinting
        </h1>
        <p className="mt-1 text-sm text-[var(--k-text-muted)]">
          Similarity alone never classifies a message as fraudulent. Matches highlight phrasing overlap with stored reference campaigns.
        </p>
      </div>

      <form onSubmit={handleCompare} className="k-card p-6 space-y-4">
        <textarea rows={3} value={queryText} onChange={(e) => setQueryText(e.target.value)} placeholder="Paste a message to compare against known patterns..." className="k-input w-full p-3 text-sm" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {error ? <p className="text-xs text-[#C94C50]">{error}</p> : <span className="text-xs text-[var(--k-text-muted)]">Uses scikit-learn TfidfVectorizer</span>}
          <button type="submit" disabled={loading} className="k-btn-primary inline-flex items-center gap-2 px-5 text-xs">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Compare Patterns
          </button>
        </div>
        {matches && (
          <div className="space-y-2 border-t border-[var(--k-border)] pt-3">
            {matches.length === 0 ? (
              <p className="text-xs text-[var(--k-text-muted)]">No strong phrasing overlap found.</p>
            ) : (
              matches.map((m) => (
                <div key={m.campaign_id} className="k-card-muted flex flex-wrap items-center justify-between gap-2 p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--k-text)]">{m.name}</p>
                    <p className="text-[var(--k-text-muted)]">{m.note}</p>
                  </div>
                  <span className="rounded-full bg-[#087E83]/12 px-3 py-1 font-mono font-bold text-[#087E83]">
                    {Math.round(m.similarity_score * 100)}% match
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {campaigns.map((c) => (
          <div key={c.id} className="k-card p-6 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--k-text)]">{c.name}</h3>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#087E83]">
                  {c.category.replace('_', ' ')} {c.is_demo ? '· Demo Reference' : ''}
                </p>
              </div>
              <span className="rounded-full bg-[var(--k-surface-muted)] px-2.5 py-1 font-mono text-xs text-[var(--k-text-muted)]">{c.report_count} linked</span>
            </div>
            <p className="text-xs text-[var(--k-text)] leading-relaxed">{c.description_en}</p>
            <p className="lang-tamil text-xs text-[var(--k-text-muted)] leading-relaxed">{c.description_ta}</p>
            <div className="flex flex-wrap gap-1.5">
              {c.pattern_keywords.map((kw) => (
                <span key={kw} className="rounded-full border border-[var(--k-border)] bg-[var(--k-surface-muted)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--k-text)]">{kw}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
