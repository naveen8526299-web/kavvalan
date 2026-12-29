import React from 'react';
import { RiskLevel, RiskTier } from '../types';

export function RiskGauge({
  score,
  level,
  tier,
}: {
  score: number;
  level: RiskLevel;
  tier?: RiskTier;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const resolvedTier: RiskTier =
    tier || (clamped >= 50 ? 'HIGH' : clamped >= 25 ? 'SUSPICIOUS' : 'LOW');

  const palette =
    resolvedTier === 'HIGH'
      ? { stroke: '#C94C50', text: 'text-[#C94C50]', bg: 'bg-[#C94C50]/12', label: 'HIGH RISK' }
      : resolvedTier === 'SUSPICIOUS'
        ? { stroke: '#D99A32', text: 'text-[#B57B14] dark:text-[#F0B85A]', bg: 'bg-[#D99A32]/15', label: 'SUSPICIOUS' }
        : { stroke: '#23845B', text: 'text-[#23845B] dark:text-[#5AD09B]', bg: 'bg-[#23845B]/12', label: 'LOW RISK' };

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75;
  const arcLength = circumference * arcFraction;
  const dashOffset = arcLength * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-[225deg]" aria-hidden="true">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-[#E7ECEF] dark:text-white/10"
            strokeWidth="12"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke={palette.stroke}
            strokeWidth="12"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
          <span className="font-mono text-4xl font-bold tracking-tight text-[var(--k-text)]">
            {clamped}
          </span>
          <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--k-text-muted)]">
            of 100
          </span>
          <span
            className={`mt-2 rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wider ${palette.bg} ${palette.text}`}
          >
            {palette.label}
          </span>
        </div>
      </div>
      <p className="mt-1 text-center text-[11px] text-[var(--k-text-muted)]">
        Illustrative risk index · Detail: {level} · Not a probability
      </p>
    </div>
  );
}
