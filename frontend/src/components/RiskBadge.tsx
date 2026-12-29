import React from 'react';
import { RiskLevel } from '../types';

const STYLE_MAP: Record<string, string> = {
  LOW: 'bg-[#23845B]/12 text-[#1B6B49] dark:text-[#6EE0AE] border-[#23845B]/30',
  low: 'bg-[#23845B]/12 text-[#1B6B49] dark:text-[#6EE0AE] border-[#23845B]/30',
  SUSPICIOUS: 'bg-[#D99A32]/15 text-[#8F600B] dark:text-[#F5C569] border-[#D99A32]/35',
  MEDIUM: 'bg-[#D99A32]/15 text-[#8F600B] dark:text-[#F5C569] border-[#D99A32]/35',
  medium: 'bg-[#D99A32]/15 text-[#8F600B] dark:text-[#F5C569] border-[#D99A32]/35',
  HIGH: 'bg-[#C94C50]/12 text-[#9E2A2F] dark:text-[#F59296] border-[#C94C50]/30',
  high: 'bg-[#C94C50]/12 text-[#9E2A2F] dark:text-[#F59296] border-[#C94C50]/30',
  CRITICAL: 'bg-[#C94C50]/16 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#C94C50]/40',
  critical: 'bg-[#C94C50]/16 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#C94C50]/40',
  info: 'bg-[#087E83]/12 text-[#066266] dark:text-[#62D4C8] border-[#087E83]/30',
  verified: 'bg-[#23845B]/12 text-[#1B6B49] dark:text-[#6EE0AE] border-[#23845B]/30',
  pending: 'bg-[#D99A32]/15 text-[#8F600B] dark:text-[#F5C569] border-[#D99A32]/35',
  rejected: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/25',
  consistent: 'bg-[#23845B]/12 text-[#1B6B49] dark:text-[#6EE0AE] border-[#23845B]/30',
  mismatch: 'bg-[#C94C50]/14 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#C94C50]/35',
  unclear: 'bg-[#D99A32]/15 text-[#8F600B] dark:text-[#F5C569] border-[#D99A32]/35',
};

export function RiskBadge({ level, label }: { level: RiskLevel | string; label?: string }) {
  const cls =
    STYLE_MAP[level] || 'bg-[#E7ECEF] text-[#172438] dark:bg-white/10 dark:text-slate-200 border-[var(--k-border)]';
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {label ?? level}
    </span>
  );
}
