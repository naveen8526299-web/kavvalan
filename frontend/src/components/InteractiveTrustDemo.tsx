import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Play,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Store,
  UserCheck,
} from 'lucide-react';
import { useSound } from '../hooks/useSound';

type ScenarioKey = 'matching' | 'mismatch';

interface DemoResultRow {
  label: string;
  value: string;
  tone: 'teal' | 'amber' | 'red' | 'slate';
}

const DEMO_SCENARIOS: Record<
  ScenarioKey,
  {
    name: string;
    upiId: string;
    amount: string;
    note: string;
    steps: string[];
    rows: DemoResultRow[];
    verdict: string;
    verdictTa: string;
    isAlert: boolean;
  }
> = {
  matching: {
    name: 'Campus Cafe (Demo Shop)',
    upiId: 'campuscafe.demo@okaxis',
    amount: 'INR 120.00',
    note: 'Tea and snacks',
    steps: [
      'QR code detected (UPI pay URI)',
      'Payment details extracted (pa, pn, am, cu, tn)',
      'Recipient details examined (encoded vs expected)',
      'Merchant information checked (PSP adapter unavailable — honest fallback)',
      'Location consistency evaluated (sample RS Puram coordinates)',
      'Reputation signals checked (local database)',
      'Verification report displayed (DEMO DATA)',
    ],
    rows: [
      { label: 'Recipient details', value: 'Unverified (PSP API not connected)', tone: 'slate' },
      { label: 'Merchant identity', value: 'Unverified (Demo data)', tone: 'slate' },
      { label: 'Location', value: 'Consistent (Sample ~120 m)', tone: 'teal' },
      { label: 'Reputation', value: 'No known reports found', tone: 'slate' },
      { label: 'Payment details', value: 'Matched (QR syntax valid)', tone: 'teal' },
    ],
    verdict: 'Consistent demo payload — still verify the final beneficiary name in your official UPI app.',
    verdictTa: 'உதாரணத் தரவு பொருந்துகிறது — ஆனாலும் அதிகாரப்பூர்வ UPI செயலியில் பெறுநர் பெயரைச் சரிபார்க்கவும்.',
    isAlert: false,
  },
  mismatch: {
    name: 'PersonalUser (Claimed: Electronics Shop)',
    upiId: 'refund.personal@demo',
    amount: 'INR 4,999.00 (Expected: INR 199.00)',
    note: 'Enter UPI PIN to claim refund',
    steps: [
      'QR code detected (UPI collect/deceptive payload)',
      'Payment details extracted (amount & note parsed)',
      'Recipient details examined (name mismatch flagged)',
      'Merchant information checked (PSP adapter unavailable)',
      'Location consistency evaluated (not checked)',
      'Reputation signals checked (demo phrasing overlap)',
      'Critical warning report displayed (DEMO DATA)',
    ],
    rows: [
      { label: 'Recipient details', value: 'Mismatch (conflicts with expected shop)', tone: 'red' },
      { label: 'Merchant identity', value: 'Unverified', tone: 'slate' },
      { label: 'Location', value: 'Not checked', tone: 'slate' },
      { label: 'Reputation', value: 'Suspicious wording detected', tone: 'amber' },
      { label: 'Payment details', value: 'Mismatch (Amount & PIN trap note)', tone: 'red' },
    ],
    verdict: 'High caution! Name mismatch, amount mismatch, and deceptive refund/PIN wording detected.',
    verdictTa: 'அதிக கவனம்! பெயர் மற்றும் தொகை முரண்பாடு உள்ளது. பணம் பெற UPI PIN ஒருபோதும் தேவையில்லை.',
    isAlert: true,
  },
};

const TONE_CLASS: Record<DemoResultRow['tone'], string> = {
  teal: 'bg-[#087E83]/12 text-[#066266] dark:text-[#65D4C8] border-[#087E83]/30',
  amber: 'bg-[#E6A23C]/16 text-[#8F600B] dark:text-[#F5C569] border-[#E6A23C]/35',
  red: 'bg-[#D94E58]/14 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#D94E58]/35',
  slate: 'bg-[#EFF3F6] text-[#526277] dark:bg-white/10 dark:text-slate-300 border-[var(--k-border)]',
};

export function InteractiveTrustDemo() {
  const { play } = useSound();
  const [scenario, setScenario] = useState<ScenarioKey>('mismatch');
  const [activeStep, setActiveStep] = useState<number>(7);
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | null>(null);

  const data = DEMO_SCENARIOS[scenario];

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const runDemo = (nextKey: ScenarioKey = scenario) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setScenario(nextKey);
    setRunning(true);
    setActiveStep(0);
    play('scan');

    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      setActiveStep(step);
      if (step >= 7) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRunning(false);
        play(DEMO_SCENARIOS[nextKey].isAlert ? 'warning' : 'success');
      }
    }, 340);
  };

  const icons = [QrCode, Store, UserCheck, Store, MapPin, ShieldAlert, CheckCircle2];

  return (
    <div className="k-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--k-border)] bg-[#10233F] dark:bg-gradient-to-r dark:from-[#0B241B] dark:via-[#163B2D] dark:to-[#7B1E3A] px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#65D4C8] dark:bg-[#C4A5F5] k-pulse-soft" />
          <span className="text-sm font-bold">Interactive 7-Step Verification Demo</span>
        </div>
        <span className="rounded-full bg-[#E6A23C]/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C569]">
          Demo Data · Simulated Flow
        </span>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => runDemo('matching')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                scenario === 'matching'
                  ? 'border-[#087E83] bg-[#087E83]/12 text-[#087E83] dark:text-[#65D4C8]'
                  : 'border-[var(--k-border)] text-[var(--k-text-muted)]'
              }`}
            >
              Matching Shop (DEMO)
            </button>
            <button
              type="button"
              onClick={() => runDemo('mismatch')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                scenario === 'mismatch'
                  ? 'border-[#D94E58] bg-[#D94E58]/12 text-[#9E2A2F] dark:text-rose-200'
                  : 'border-[var(--k-border)] text-[var(--k-text-muted)]'
              }`}
            >
              Mismatch / Trap (DEMO)
            </button>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={() => runDemo(scenario)}
            className="k-btn-primary inline-flex items-center gap-1.5 px-4 text-xs disabled:opacity-60"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : activeStep === 7 ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Scanning...' : 'Replay Demo'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 7-Step Pipeline */}
          <div className="space-y-2 lg:col-span-6">
            {data.steps.map((label, idx) => {
              const Icon = icons[idx];
              const done = activeStep > idx;
              const current = activeStep === idx && running;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                    done
                      ? 'border-[#087E83]/30 bg-[#087E83]/6 text-[var(--k-text)]'
                      : current
                        ? 'border-[#2864D7] bg-[#2864D7]/10 text-[#2864D7] dark:text-blue-200'
                        : 'border-[var(--k-border)] bg-[var(--k-surface-muted)]/50 text-[var(--k-text-muted)] opacity-65'
                  }`}
                >
                  <span className="font-mono text-[10px] font-bold text-[#087E83]">0{idx + 1}</span>
                  {current ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <Icon className={`h-4 w-4 shrink-0 ${done ? 'text-[#087E83]' : ''}`} />}
                  <span className="font-medium">{label}</span>
                </div>
              );
            })}
          </div>

          {/* Demo Output Card */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
            <div className="k-card-muted p-4 space-y-1 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--k-text-muted)]">Sample Payload (DEMO)</p>
              <p className="font-bold text-[var(--k-text)]">{data.name}</p>
              <p className="font-mono text-[#087E83]">{data.upiId} · {data.amount}</p>
              <p className="text-[var(--k-text-muted)]">Note: {data.note}</p>
            </div>

            <div className="space-y-2">
              {data.rows.map((row) => (
                <div key={row.label} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--k-text-muted)]">{row.label}</span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASS[row.tone]}`}>
                    {activeStep >= 7 ? row.value : 'Pending...'}
                  </span>
                </div>
              ))}
            </div>

            {activeStep >= 7 && (
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 k-fade-up ${
                  data.isAlert
                    ? 'border-[#D94E58]/40 bg-[#D94E58]/10 text-[#9E2A2F] dark:text-rose-200'
                    : 'border-[#087E83]/35 bg-[#087E83]/8 text-[#066266] dark:text-[#65D4C8]'
                }`}
              >
                <p className="flex items-center gap-1.5 font-bold">
                  {data.isAlert ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  {data.verdict}
                </p>
                <p className="lang-tamil opacity-90">{data.verdictTa}</p>
              </div>
            )}

            <Link to="/trust-scan" className="k-btn-navy inline-flex items-center justify-center gap-2 text-xs">
              Launch Real Trust Scan Workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
