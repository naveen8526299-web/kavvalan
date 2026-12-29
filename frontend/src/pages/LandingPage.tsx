import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Chrome,
  Download,
  Lock,
  Mail,
  MapPin,
  MessageSquareWarning,
  QrCode,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  WifiOff,
} from 'lucide-react';
import { HeroShield3D } from '../components/HeroShield3D';
import { InteractiveTrustDemo } from '../components/InteractiveTrustDemo';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useSound } from '../hooks/useSound';

const FAQ_ITEMS = [
  {
    q: 'Does KAAVAL block payments inside Google Pay, PhonePe, or Paytm?',
    a: 'No. KAAVAL is an independent payment safety companion. It inspects messages, URLs, UPI IDs, and QR codes before you open your payment app, and never overlays or blocks third-party UPI apps.',
  },
  {
    q: 'Do I ever need to enter my UPI PIN, OTP, or bank password?',
    a: 'Never. KAAVAL never asks for credentials, and automatically redacts numeric PINs/OTPs if accidentally pasted into a message.',
  },
  {
    q: 'Can KAAVAL guarantee that a merchant or QR code is 100% safe?',
    a: 'No. A valid UPI ID, a public listing, or the absence of a scam report does not prove merchant ownership or safety. Always check the final beneficiary name and amount in your official UPI app.',
  },
  {
    q: 'How does Offline Guardian protect my privacy?',
    a: 'Offline mode executes deterministic English, Tamil, and Tanglish rules 100% inside your browser or device. Zero message contents are transmitted over the network.',
  },
];

export function LandingPage() {
  const { play } = useSound();
  const { canInstall, installed, promptInstall } = usePwaInstall();
  const [openFaq, setOpenFaq] = useState<number>(0);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactNote, setContactNote] = useState<string | null>(null);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    play('success');
    setContactNote(
      'Demo contact form validated locally — no external email server is connected in this environment. Use your team email or GitHub repo for live inquiries.',
    );
    setContactName('');
    setContactEmail('');
    setContactMsg('');
  };

  return (
    <div className="relative">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[var(--k-border)]">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="k-fade-up space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#087E83]/30 bg-[#087E83]/10 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#087E83] dark:text-[#65D4C8]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Designed for safer digital payments.
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#10233F] dark:text-[#F5F2FB] sm:text-5xl lg:text-[56px] leading-[1.06]">
                Your Payment Safety Starts{' '}
                <span className="bg-gradient-to-r from-[#087E83] via-[#2864D7] to-[#8B63D9] dark:from-[#C4A5F5] dark:via-[#E2D4FB] dark:to-[#D95D82] bg-clip-text text-transparent">
                  Before You Pay.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--k-text-muted)] sm:text-lg">
                Verify payment details, understand suspicious requests and make more informed UPI payment decisions with KAAVAL.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/trust-scan"
                  onClick={() => play('scan')}
                  className="k-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm"
                >
                  Verify a Payment
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#live-demo"
                  onClick={() => play('click')}
                  className="k-btn-secondary inline-flex items-center gap-2 px-6 py-3 text-sm"
                >
                  Explore KAAVAL
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-[var(--k-text-muted)]">
                <span className="inline-flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-[#087E83]" /> Protection</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#2864D7]" /> Trust</span>
                <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-[#8B63D9]" /> Intelligence</span>
                <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-[#23845B]" /> Privacy</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroShield3D />
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW KAAVAL WORKS */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-10 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087E83]">How KAAVAL Works</p>
          <h2 className="mt-2 text-3xl font-extrabold text-[#10233F] dark:text-white">
            Before you pay, ask Kaaval.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { num: '01', color: '#087E83', title: 'Share or Scan', desc: 'Paste a message, share from WhatsApp/SMS, or inspect a UPI QR code.' },
            { num: '02', color: '#2864D7', title: 'Decode Safely', desc: 'Extract payment fields locally without opening links or triggering payments.' },
            { num: '03', color: '#8B63D9', title: 'Check 6 Signals', desc: 'Inspect QR integrity, beneficiary status, business, location, and reputation independently.' },
            { num: '04', color: '#23845B', title: 'Decide Confidently', desc: 'Hear plain-language English, Tamil, or Tanglish guidance before using your UPI app.' },
          ].map((s) => (
            <div key={s.num} className="k-card k-card-interactive p-6" style={{ borderTop: `3px solid ${s.color}` }}>
              <span className="font-mono text-2xl font-bold opacity-35" style={{ color: s.color }}>{s.num}</span>
              <h3 className="mt-3 text-base font-bold text-[var(--k-text)]">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--k-text-muted)]">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. LIVE INTERACTIVE VERIFICATION DEMO */}
      <section id="live-demo" className="mx-auto max-w-7xl px-6 pb-16">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#2864D7]">Interactive Walkthrough</p>
          <h2 className="mt-2 text-3xl font-extrabold text-[#10233F] dark:text-white">
            See every verification step in action.
          </h2>
          <p className="mt-1 text-sm text-[var(--k-text-muted)]">
            Clearly labeled sample scenarios — replay the 7-step flow or switch between matching and mismatch cases.
          </p>
        </div>
        <InteractiveTrustDemo />
      </section>

      {/* 4, 5, 6, 7. TRUST SCAN, MERCHANT VERIFICATION, LOCATION & SCAM DETECTION */}
      <section className="mx-auto max-w-7xl px-6 pb-16 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Merchant Verification Matrix */}
          <div className="k-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#087E83]">
              <Store className="h-5 w-5" />
              <h3 className="text-lg font-bold text-[var(--k-text)]">Merchant Verification Statuses</h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
              We never confuse a public map listing, a valid UPI ID, or a business name with authoritative ownership proof.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                ['VERIFIED', 'Authoritative provider confirmed', '#23845B'],
                ['MATCHED', 'Available fields are consistent', '#087E83'],
                ['PARTIALLY VERIFIED', 'Some checks complete, others pending', '#E6A23C'],
                ['UNVERIFIED', 'No authorised source connected', '#64748B'],
                ['MISMATCH', 'Relevant details conflict', '#D94E58'],
                ['SUSPICIOUS', 'Evidence suggests potential fraud', '#D94E58'],
              ].map(([label, desc, col]) => (
                <div key={label} className="k-card-muted p-3 space-y-0.5">
                  <p className="font-mono text-[10px] font-bold" style={{ color: col }}>{label}</p>
                  <p className="text-[11px] text-[var(--k-text-muted)]">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Location Consistency + QR & Scam Detection */}
          <div className="grid grid-cols-1 gap-5">
            <div className="k-card k-card-interactive p-6 flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2864D7]/12 text-[#2864D7]">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--k-text)]">Location Consistency (Consent-Based)</h3>
                <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
                  One-time GPS check computes Haversine distance against a reference shop address while accounting for indoor accuracy, multi-branch shops, and delivery merchants.
                </p>
              </div>
            </div>

            <div className="k-card k-card-interactive p-6 flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#087E83]/12 text-[#087E83]">
                <QrCode className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--k-text)]">UPI QR &amp; Payload Integrity</h3>
                <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
                  Locally decodes <code className="font-mono">pa</code>, <code className="font-mono">pn</code>, <code className="font-mono">am</code>, <code className="font-mono">cu</code>, and <code className="font-mono">tn</code> to catch <code className="font-mono">upi://collect</code> traps and deceptive refund notes before opening any payment app.
                </p>
              </div>
            </div>

            <div className="k-card k-card-interactive p-6 flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D94E58]/12 text-[#D94E58]">
                <MessageSquareWarning className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--k-text)]">Multilingual Scam Detection &amp; Offline Guardian</h3>
                <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
                  Highlights suspicious phrases across <strong>English, தமிழ், and Tanglish</strong> with optional Voice Guardian read-aloud and 100% local offline execution.
                </p>
                <Link to="/check" className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#087E83] hover:underline">
                  Open Check Payment <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FAMILY GUARDIAN */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="k-card overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="p-8 space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23845B]/12 px-3 py-1 text-xs font-bold text-[#1B6B49] dark:text-[#65D4C8]">
              <Users className="h-3.5 w-3.5" /> Family Guardian
            </span>
            <h2 className="text-3xl font-extrabold text-[#10233F] dark:text-white">
              Warm protection for parents &amp; loved ones.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--k-text-muted)]">
              Invite trusted family members to receive consent-based STOP and VERIFY advisory alerts when high-risk warnings appear. Alerts clearly remain advisory — KAAVAL cannot automatically block UPI transactions.
            </p>
            <Link to="/guardian" className="k-btn-primary inline-flex items-center gap-2 px-5 text-sm">
              Set Up Family Guardian <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="bg-[#10233F] dark:bg-gradient-to-br dark:from-[#123327] dark:to-[#7B1E3A] p-8 text-white space-y-3 lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-xl border border-white/10 dark:border-[#C4A5F5]/25 bg-[#182F4F] dark:bg-[#0B241B]/75 p-4 space-y-1 text-xs">
              <p className="text-[#65D4C8] dark:text-[#C4A5F5] font-bold">Simulated Alert Example</p>
              <p className="font-semibold">HIGH RISK warning shared by Parent</p>
              <p className="text-slate-300">Message requested UPI PIN for a "refund". Preview shared only with explicit consent.</p>
              <div className="flex gap-2 pt-2">
                <span className="rounded-lg bg-[#D94E58]/25 px-2.5 py-1 text-[10px] font-bold text-rose-200">Recommend STOP</span>
                <span className="rounded-lg bg-[#23845B]/25 px-2.5 py-1 text-[10px] font-bold text-emerald-200">VERIFY First</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. SECURITY & PRIVACY */}
      <section id="security" className="mx-auto max-w-7xl px-6 pb-16">
        <div className="k-card p-8 space-y-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087E83]">Security &amp; Privacy</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#10233F] dark:text-white">
              Privacy-first by architecture.
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {[
              [Lock, 'Zero Credentials Stored', 'Never collects UPI PINs, OTPs, CVVs, or banking passwords.'],
              [WifiOff, 'Local Offline Option', 'Analyse sensitive messages right inside your browser with zero uploads.'],
              [ShieldAlert, 'SSRF-Safe URL Checks', 'Inspects links statically — never visits suspicious addresses.'],
              [ShieldCheck, 'Honest Claims Only', 'No unsupported bank-certified, government-approved, or 100% fraud-proof claims.'],
            ].map(([Icon, title, desc]: any) => (
              <div key={title} className="k-card-muted p-4 space-y-1.5">
                <Icon className="h-5 w-5 text-[#087E83]" />
                <p className="font-bold text-[var(--k-text)]">{title}</p>
                <p className="text-[var(--k-text-muted)] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
          <Link to="/privacy" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087E83] hover:underline">
            Read full Privacy &amp; Security documentation <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* 10. ABOUT + 13. DOWNLOAD KAAVAL */}
      <section className="mx-auto max-w-7xl px-6 pb-16 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="k-card p-7 space-y-3 lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8B63D9]">About KAAVAL</p>
          <h2 className="text-2xl font-extrabold text-[#10233F] dark:text-white">Built to protect everyday payments.</h2>
          <p className="text-sm leading-relaxed text-[var(--k-text-muted)]">
            KAAVAL (காவல் — meaning <em>Protection / Guardian</em>) combines transparent security engineering with Tamil-first accessibility so everyone can pause and verify before tapping Pay.
          </p>
          <Link to="/about" className="inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-[#087E83] hover:underline">
            Explore Architecture &amp; Limitations <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="k-card p-7 space-y-4 lg:col-span-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087E83]">Download &amp; Quick Access</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <button
              type="button"
              onClick={() => { play('click'); void promptInstall(); }}
              className="k-card-muted p-4 text-left hover:border-[#087E83] transition space-y-1.5"
            >
              <Download className="h-5 w-5 text-[#087E83]" />
              <p className="font-bold text-[var(--k-text)]">{installed ? 'PWA Installed' : canInstall ? 'Install Web App' : 'PWA Ready'}</p>
              <p className="text-[11px] text-[var(--k-text-muted)]">Web Share Target enabled</p>
            </button>
            <Link to="/quick-shield" className="k-card-muted p-4 hover:border-[#087E83] transition space-y-1.5">
              <Chrome className="h-5 w-5 text-[#2864D7]" />
              <p className="font-bold text-[var(--k-text)]">Chrome Extension</p>
              <p className="text-[11px] text-[var(--k-text-muted)]">MV3 ready to load unpacked</p>
            </Link>
            <Link to="/quick-shield" className="k-card-muted p-4 hover:border-[#087E83] transition space-y-1.5">
              <Smartphone className="h-5 w-5 text-[#8B63D9]" />
              <p className="font-bold text-[var(--k-text)]">Android / iOS Source</p>
              <p className="text-[11px] text-[var(--k-text-muted)]">Native modules ready to build</p>
            </Link>
          </div>
        </div>
      </section>

      {/* 11. FAQ + 12. CONTACT */}
      <section id="contact" className="mx-auto max-w-7xl px-6 pb-20 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#087E83]">FAQ</p>
          <h2 className="text-2xl font-extrabold text-[#10233F] dark:text-white mb-4">Frequently Asked Questions</h2>
          {FAQ_ITEMS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="k-card overflow-hidden">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => { play('click'); setOpenFaq(open ? -1 : idx); }}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-bold text-[var(--k-text)]"
                >
                  <span>{item.q}</span>
                  {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                </button>
                {open && <p className="border-t border-[var(--k-border)] px-5 py-3.5 text-xs leading-relaxed text-[var(--k-text-muted)]">{item.a}</p>}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleContactSubmit} className="k-card p-6 space-y-3.5 lg:col-span-5">
          <div className="flex items-center gap-2 text-[#087E83]">
            <Mail className="h-5 w-5" />
            <h2 className="text-xl font-extrabold text-[#10233F] dark:text-white">Contact Team</h2>
          </div>
          <p className="text-xs text-[var(--k-text-muted)]">Questions, merchant partnerships, or security feedback.</p>
          <input type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Your name" className="k-input w-full px-3.5 py-2.5 text-xs" />
          <input type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="you@example.com" className="k-input w-full px-3.5 py-2.5 text-xs" />
          <textarea rows={3} required value={contactMsg} onChange={(e) => setContactMsg(e.target.value)} placeholder="Your message (never share PINs/OTPs)" className="k-input w-full p-3 text-xs" />
          <button type="submit" className="k-btn-primary w-full text-sm">Send Message</button>
          {contactNote && <p className="rounded-xl bg-[#087E83]/8 p-3 text-xs text-[#066266] dark:text-[#65D4C8]">{contactNote}</p>}
        </form>
      </section>
    </div>
  );
}
