import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Chrome,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Zap,
} from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  clearFingerprintCache,
  FingerprintCacheState,
  readFingerprintCache,
  refreshFingerprintCache,
} from '../services/fingerprintCache';

export function QuickShieldPage() {
  const navigate = useNavigate();
  const { canInstall, installed, promptInstall } = usePwaInstall();

  const [cache, setCache] = useState<FingerprintCacheState | null>(() => readFingerprintCache());
  const [cacheBusy, setCacheBusy] = useState(false);
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);
  const [installMsg, setInstallMsg] = useState<string | null>(null);
  const [clipPreview, setClipPreview] = useState<string | null>(null);
  const [clipError, setClipError] = useState<string | null>(null);

  useEffect(() => {
    setCache(readFingerprintCache());
  }, []);

  const handleInstall = async () => {
    const res = await promptInstall();
    if (res === 'accepted') setInstallMsg('KAAVAL has been installed on your device.');
    else if (res === 'dismissed') setInstallMsg('Install prompt dismissed.');
    else setInstallMsg('Browser install prompt is unavailable here. Use browser menu → "Install app" / "Add to Home Screen" over HTTPS.');
  };

  const handleRefreshCache = async () => {
    setCacheBusy(true);
    setCacheMsg(null);
    try {
      const updated = await refreshFingerprintCache();
      setCache(updated);
      setCacheMsg(`Cached ${updated.entries.length} SHA-256 reference fingerprint(s) for 24 hours. Absence from cache does NOT mean safe.`);
    } catch (err: any) {
      setCacheMsg(err?.message || 'Could not update fingerprint cache from backend.');
    } finally {
      setCacheBusy(false);
    }
  };

  const handleClearCache = () => {
    clearFingerprintCache();
    setCache(null);
    setCacheMsg('Local fingerprint cache cleared.');
  };

  const handleReadClipboard = async () => {
    setClipError(null);
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      setClipError('Clipboard API is unavailable in this browser context. Open /check and paste manually.');
      return;
    }
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt.trim()) {
        setClipError('Your clipboard appears empty.');
        return;
      }
      setClipPreview(txt.slice(0, 5000));
    } catch {
      setClipError('Clipboard permission was denied. KAAVAL never reads your clipboard silently.');
    }
  };

  const sendToChecker = (payload: { text?: string; url?: string; vpa?: string }) => {
    const sp = new URLSearchParams();
    sp.set('shared', '1');
    if (payload.text) sp.set('text', payload.text);
    if (payload.url) sp.set('url', payload.url);
    if (payload.vpa) sp.set('vpa', payload.vpa);
    navigate(`/check?${sp.toString()}`);
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="k-card p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between border-l-4 border-l-[#087E83]">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#087E83]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#087E83]">
            <Zap className="h-3.5 w-3.5" /> KAAVAL Quick Shield
          </div>
          <h1 className="text-3xl font-extrabold text-[#101D35] dark:text-white">
            One tap. One check. Safer payments.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--k-text-muted)]">
            Wherever a suspicious payment message appears — WhatsApp, SMS, Gmail, or the browser — reach KAAVAL in one step with explicit user consent and zero silent spying.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="k-btn-primary inline-flex items-center gap-2 px-5 text-sm"
          >
            <Download className="h-4 w-4" />
            {installed ? 'Installed' : canInstall ? 'Install KAAVAL App' : 'Install as PWA'}
          </button>
          <Link to="/check" className="k-btn-secondary inline-flex items-center gap-2 px-5 text-sm">
            Open Scanner <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {installMsg && (
        <div className="rounded-xl border border-[#087E83]/30 bg-[#087E83]/8 px-4 py-2.5 text-xs text-[#066266] dark:text-[#62D4C8]">
          {installMsg}
        </div>
      )}

      {/* Smart Clipboard & Simulated Share Target Workflows */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="k-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[#087E83]" />
            <h2 className="text-lg font-bold text-[var(--k-text)]">Smart Clipboard Check</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
            Reads your clipboard <strong>only when you tap the button below</strong>. Always shows a preview before analysis and never stores clipboard contents silently.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleReadClipboard()} className="k-btn-primary px-5 text-xs">
              Check Clipboard
            </button>
            {clipPreview && (
              <button type="button" onClick={() => setClipPreview(null)} className="k-btn-secondary inline-flex items-center gap-1 px-4 text-xs">
                <Trash2 className="h-3.5 w-3.5" /> Clear Preview
              </button>
            )}
          </div>
          {clipError && (
            <p className="rounded-lg border border-[#D99A32]/35 bg-[#D99A32]/10 p-3 text-xs text-[#8F600B] dark:text-[#F5C569]">
              {clipError}
            </p>
          )}
          {clipPreview && (
            <div className="k-card-muted p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
                Clipboard Preview (not analysed yet)
              </p>
              <p className="max-h-32 overflow-y-auto break-words text-xs text-[var(--k-text)]">{clipPreview}</p>
              <button
                type="button"
                onClick={() => sendToChecker({ text: clipPreview })}
                className="k-btn-navy inline-flex items-center gap-2 px-4 py-2 text-xs"
              >
                Analyse Preview in KAAVAL <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Web Share Target Testbench */}
        <div className="k-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-[#087E83]" />
            <h2 className="text-lg font-bold text-[var(--k-text)]">Web Share Target (Working)</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
            Configured via <code className="font-mono">manifest.webmanifest</code> and local <code className="font-mono">sw.js</code>. Compatible Android browsers can share text, links, and QR images directly to KAAVAL locally without automatic server uploads.
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
            Test Incoming Share Flows:
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => sendToChecker({ text: 'WhatsApp forward: Your bank account will be blocked today. Enter your UPI PIN immediately to receive refund.' })}
              className="k-btn-secondary px-3 py-2 text-xs"
            >
              Simulate WhatsApp Share
            </button>
            <button
              type="button"
              onClick={() => sendToChecker({ url: 'http://sbi-kyc-verify-alert.xyz/update' })}
              className="k-btn-secondary px-3 py-2 text-xs"
            >
              Simulate SMS URL Share
            </button>
            <button
              type="button"
              onClick={() => sendToChecker({ vpa: 'upi://pay?pa=refund-desk@fakeupi&pn=RefundDesk&am=4999&cu=INR&tn=Enter%20PIN%20to%20claim' })}
              className="k-btn-secondary px-3 py-2 text-xs"
            >
              Simulate UPI URI Share
            </button>
          </div>
        </div>
      </div>

      {/* Local Cached Scam Fingerprints */}
      <div className="k-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
              <Database className="h-5 w-5 text-[#087E83]" /> Offline Known-Scam Fingerprint Cache (24h Expiry)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--k-text-muted)]">
              Stores only SHA-256 hashes (zero personal data). Refresh requires your explicit click. Absence from cache never labels a payment safe.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={cacheBusy}
              onClick={() => void handleRefreshCache()}
              className="k-btn-secondary inline-flex items-center gap-1.5 px-4 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cacheBusy ? 'animate-spin' : ''}`} />
              {cacheBusy ? 'Updating...' : 'Update Cache'}
            </button>
            {cache && (
              <button type="button" onClick={handleClearCache} className="k-btn-secondary px-3 text-xs text-[#C94C50]">
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="k-card-muted grid grid-cols-1 gap-3 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[var(--k-text-muted)]">Cached Hash Entries</p>
            <p className="mt-1 font-mono text-lg font-bold text-[var(--k-text)]">{cache ? cache.entries.length : 0}</p>
          </div>
          <div>
            <p className="text-[var(--k-text-muted)]">Last Updated</p>
            <p className="mt-1 font-mono text-[var(--k-text)]">
              {cache ? new Date(cache.updated_at).toLocaleTimeString() : 'Not downloaded yet'}
            </p>
          </div>
          <div>
            <p className="text-[var(--k-text-muted)]">Auto-Expiry</p>
            <p className="mt-1 font-mono text-[var(--k-text)]">
              {cache ? new Date(cache.expires_at).toLocaleString() : '24h TTL on update'}
            </p>
          </div>
        </div>
        {cacheMsg && <p className="text-xs font-medium text-[#087E83]">{cacheMsg}</p>}
      </div>

      {/* Platform Integration Status Matrix */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="k-card p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <Chrome className="h-6 w-6 text-[#087E83]" />
            <span className="rounded-full bg-[#23845B]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#1B6B49] dark:text-[#6EE0AE]">
              READY TO LOAD
            </span>
          </div>
          <h3 className="text-sm font-bold text-[var(--k-text)]">Chrome Extension (MV3)</h3>
          <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
            Least-privilege extension in <code className="font-mono">extensions/chrome/</code>. Context menu <em>"Check with KAAVAL"</em>, quick popup result, zero browsing history collection, zero all-site scripts.
          </p>
          <p className="text-[11px] text-[#087E83] font-mono">chrome://extensions → Load unpacked</p>
        </div>

        <div className="k-card p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <Smartphone className="h-6 w-6 text-[#087E83]" />
            <span className="rounded-full bg-[#D99A32]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#8F600B] dark:text-[#F5C569]">
              NATIVE SOURCE ONLY
            </span>
          </div>
          <h3 className="text-sm font-bold text-[var(--k-text)]">Android Share &amp; Quick Tile</h3>
          <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
            Kotlin/XML package in <code className="font-mono">mobile/android/</code> with <code className="font-mono">ACTION_SEND</code> intent filters, home-screen shortcut, Quick Settings tile, and <code className="font-mono">UpiUriParser</code>. Requires Android Studio/Gradle to compile &amp; test on device.
          </p>
        </div>

        <div className="k-card p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <ExternalLink className="h-6 w-6 text-[#087E83]" />
            <span className="rounded-full bg-[#D99A32]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#8F600B] dark:text-[#F5C569]">
              NATIVE SOURCE ONLY
            </span>
          </div>
          <h3 className="text-sm font-bold text-[var(--k-text)]">iOS Share Extension</h3>
          <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">
            Swift Share Extension architecture in <code className="font-mono">mobile/ios/</code>. Respects Apple sandbox limits. Web apps alone cannot register native iOS Share Extensions — requires Xcode + signing to build &amp; test.
          </p>
        </div>
      </div>

      {/* Privacy & Permissions Guarantee */}
      <div className="k-card p-5 flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#23845B]" />
        <div className="space-y-1 text-xs text-[var(--k-text-muted)]">
          <p className="font-bold text-[var(--k-text)]">Strict Zero-Spying Guarantee</p>
          <p>
            KAAVAL never silently reads WhatsApp messages, SMS inboxes, notifications, or UPI app screens; never requests Android Accessibility permissions to monitor other apps; and never captures PINs, OTPs, or banking passwords.
          </p>
        </div>
      </div>
    </div>
  );
}
