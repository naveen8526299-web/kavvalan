import React from 'react';
import { Blocks, Cpu, Info, ShieldCheck } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Mission &amp; Architecture</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <Info className="h-7 w-7 text-[#087E83]" />
          About KAAVAL (காவல்)
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-[var(--k-text-muted)]">
          KAAVAL means <strong>Protection / Guardian</strong> in Tamil. Our mission is simple: help elderly users, first-time UPI users, Tamil-speaking households, and everyday digital citizens pause and <strong>understand before they approve</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          {
            icon: Cpu,
            title: 'Engine 1 — Action Detection',
            desc: 'Determines whether a message, URL, or QR code indicates sending money, a refund claim, a UPI collect request, payment authorisation, or an unknown action.',
          },
          {
            icon: ShieldCheck,
            title: 'Engine 2 — Claim Consistency',
            desc: 'Compares what the sender promises against the detected action across English, Tamil, and Tanglish instructions.',
          },
          {
            icon: Blocks,
            title: 'Engine 3 — Explainable Risk',
            desc: 'Deterministic weighted rules serve as the primary decision system (LOW / SUSPICIOUS / HIGH), with optional TF-IDF similarity and baseline ML as secondary context.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="k-card p-6 space-y-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E83]/10 text-[#087E83]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-[var(--k-text)]">{card.title}</h2>
              <p className="text-sm leading-relaxed text-[var(--k-text-muted)]">{card.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="k-card p-6 space-y-3">
        <h2 className="text-lg font-bold text-[var(--k-text)]">Future-Compatible Scam Registry (Blockchain Scope)</h2>
        <p className="text-sm leading-relaxed text-[var(--k-text-muted)]">
          The core KAAVAL app does not depend on any live blockchain node. Today, it includes a clearly labeled <strong>simulated local SHA-256 hash chain</strong> plus a reference Solidity contract (<code className="font-mono text-xs">KaavalScamRegistry.sol</code>). In a future production rollout, only normalised SHA-256 URL/pattern hashes, timestamps, and moderated verification statuses would be stored — <strong>never</strong> victim messages, phone numbers, bank info, or raw VPAs.
        </p>
      </div>

      <div className="k-card border-l-4 border-l-[#D99A32] p-6 space-y-2">
        <h2 className="text-lg font-bold text-[var(--k-text)]">Honest Limitations</h2>
        <ul className="space-y-1.5 text-sm text-[var(--k-text-muted)]">
          <li>• KAAVAL is an independent safety companion — not affiliated with NPCI, RBI, banks, Google Pay, PhonePe, or Paytm.</li>
          <li>• It cannot verify live bank balances, merchant registrations, or block external UPI transactions.</li>
          <li>• Risk scores (0–100) are illustrative heuristic indicators, never statistical probabilities of fraud.</li>
          <li>• External Gemini AI explanations, SMTP email delivery, and live EVM testnet anchoring are optional and off by default unless credentials are configured.</li>
        </ul>
      </div>
    </div>
  );
}
