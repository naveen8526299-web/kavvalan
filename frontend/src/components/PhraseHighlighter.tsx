import React from 'react';
import { MatchedPhrase } from '../types';

const HIGHLIGHT_STYLES: Record<string, string> = {
  critical: 'bg-[#C94C50]/18 text-[#9E2A2F] dark:text-red-200 border-b-2 border-[#C94C50]',
  high: 'bg-[#C94C50]/14 text-[#9E2A2F] dark:text-orange-200 border-b-2 border-[#C94C50]/80',
  medium: 'bg-[#D99A32]/20 text-[#7C5308] dark:text-amber-200 border-b-2 border-[#D99A32]',
};

export function PhraseHighlighter({
  text,
  phrases,
}: {
  text: string;
  phrases: MatchedPhrase[];
}) {
  if (!text || !phrases.length) return null;

  // Build non-overlapping sorted ranges using actual substring positions
  const ranges: Array<{ start: number; end: number; severity: string; label: string }> = [];
  const lower = text.toLowerCase();
  for (const p of phrases) {
    const idx = lower.indexOf(p.phrase.toLowerCase());
    if (idx === -1) continue;
    const end = idx + p.phrase.length;
    if (ranges.some((r) => !(end <= r.start || idx >= r.end))) continue;
    ranges.push({ start: idx, end, severity: p.severity, label: p.label });
  }
  ranges.sort((a, b) => a.start - b.start);

  if (!ranges.length) return null;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, i) => {
    if (r.start > cursor) {
      nodes.push(<span key={`t-${i}`}>{text.slice(cursor, r.start)}</span>);
    }
    nodes.push(
      <mark
        key={`m-${i}`}
        title={r.label}
        className={`rounded px-1 py-0.5 font-medium ${HIGHLIGHT_STYLES[r.severity] || HIGHLIGHT_STYLES.medium}`}
      >
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  });
  if (cursor < text.length) {
    nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  return (
    <div className="k-card-muted p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
          Highlighted Suspicious Phrases
        </p>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[#C94C50] font-medium">
            <span className="h-2 w-2 rounded-full bg-[#C94C50]" /> High / Critical
          </span>
          <span className="inline-flex items-center gap-1 text-[#9E6A0C] dark:text-[#D99A32] font-medium">
            <span className="h-2 w-2 rounded-full bg-[#D99A32]" /> Caution
          </span>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-[var(--k-text)] break-words">{nodes}</p>
      <div className="flex flex-wrap gap-1.5 pt-1">
        {ranges.map((r, idx) => (
          <span
            key={idx}
            className="rounded-full border border-[var(--k-border)] bg-[var(--k-surface)] px-2.5 py-0.5 text-[11px] text-[var(--k-text-muted)]"
          >
            {r.label}
          </span>
        ))}
      </div>
    </div>
  );
}
