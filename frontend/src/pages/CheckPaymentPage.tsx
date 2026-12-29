import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AtSign,
  Camera,
  CameraOff,
  ClipboardCheck,
  ClipboardPaste,
  Eraser,
  Link2,
  Loader2,
  MessageSquareWarning,
  QrCode,
  ShieldCheck,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { api } from '../services/api';
import { analyzeOffline } from '../services/offlineAnalyzer';
import { checkLocalFingerprintCache } from '../services/fingerprintCache';
import { DEMO_SCENARIOS } from '../i18n/copy';
import { useLanguage } from '../hooks/useLanguage';
import { useTheme } from '../hooks/useTheme';
import { AnalysisResult } from '../types';
import { AnalysisResultPanel } from '../components/AnalysisResultPanel';

type CheckTab = 'message' | 'url' | 'vpa' | 'qr';

export function CheckPaymentPage({ initialTab = 'message' }: { initialTab?: CheckTab }) {
  const { lang } = useLanguage();
  const { processingPref } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<CheckTab>(initialTab);
  const [useOffline, setUseOffline] = useState<boolean>(processingPref === 'offline');
  const [message, setMessage] = useState('');
  const [sender, setSender] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [vpaInput, setVpaInput] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [measuredMs, setMeasuredMs] = useState<number | null>(null);
  const [cacheHitNote, setCacheHitNote] = useState<string | null>(null);
  const [clipboardPreview, setClipboardPreview] = useState<string | null>(null);
  const [sharedBanner, setSharedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const inFlightRef = useRef(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (processingPref === 'offline') setUseOffline(true);
    if (processingPref === 'online') setUseOffline(false);
  }, [processingPref]);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => void stopCamera(), []);

  const resetResults = () => {
    setResult(null);
    setError(null);
    setMeasuredMs(null);
    setCacheHitNote(null);
  };

  // Handle Web Share Target & deep-link query params (?shared=1&text=...&url=...&vpa=...&has_file=1)
  useEffect(() => {
    const sharedText = searchParams.get('text');
    const sharedTitle = searchParams.get('title');
    const sharedUrl = searchParams.get('url');
    const sharedVpa = searchParams.get('vpa');
    const shareError = searchParams.get('share_error');
    const hasFile = searchParams.get('has_file') === '1';

    if (!sharedText && !sharedTitle && !sharedUrl && !sharedVpa && !shareError && !hasFile) {
      return;
    }

    if (shareError === 'unsupported_file') {
      setError('Unsupported file type shared. KAAVAL accepts only PNG, JPG, or WEBP QR images.');
    } else if (shareError === 'file_too_large') {
      setError('Shared QR image exceeds the 5 MB safety limit.');
    } else if (shareError === 'parse_failed') {
      setError('Could not read the shared content safely.');
    }

    if (hasFile && 'caches' in window) {
      void (async () => {
        try {
          const cache = await caches.open('kaaval-pending-share-v1');
          const resp = await cache.match('/__kaaval_shared_qr__');
          if (resp) {
            const blob = await resp.blob();
            await cache.delete('/__kaaval_shared_qr__');
            const f = new File([blob], 'shared-qr.png', { type: blob.type || 'image/png' });
            setTab('qr');
            setSharedBanner('QR image received locally from Share menu. Inspecting privately in browser...');
            const decoded = await decodeLocalQr(f);
            if (decoded) {
              setQrInput(decoded);
              void runCheck('qr', decoded, false);
            } else {
              setError('No readable QR code found in the shared image.');
            }
          }
        } catch {
          setError('Could not read the locally cached shared QR image.');
        }
      })();
    } else if (sharedVpa) {
      const cleaned = sharedVpa.slice(0, 2048);
      setTab('vpa');
      setVpaInput(cleaned);
      setSharedBanner('UPI payload received via Share / Quick Shield — review before continuing.');
    } else if (sharedUrl && !sharedText) {
      const cleaned = sharedUrl.slice(0, 2048);
      setTab('url');
      setUrlInput(cleaned);
      setSharedBanner('URL received via Share / Quick Shield — preview loaded (never auto-visited).');
    } else if (sharedText || sharedTitle) {
      const combined = [sharedTitle, sharedText, sharedUrl].filter(Boolean).join('\n').slice(0, 5000);
      setTab('message');
      setMessage(combined);
      setSharedBanner('Message received via Share / Quick Shield — tap Analyse to run a check (nothing uploaded automatically).');
    }

    // Clear query params from address bar so refresh doesn't re-trigger
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const runCheck = async (
    checkTab: CheckTab,
    rawInput: string,
    isDemo = false,
    senderVal = sender,
  ) => {
    if (inFlightRef.current) return; // Prevent duplicate analysis requests
    const cleaned = rawInput.trim();
    if (cleaned.length < 3) {
      setError('Please enter at least 3 characters before running the check.');
      return;
    }
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setCacheHitNote(null);
    setClipboardPreview(null);
    setProgressLabel(useOffline ? 'Running Offline Guardian in your browser...' : 'Analysing with 3 KAAVAL engines...');
    const startedAt = performance.now();

    try {
      const cacheHit = await checkLocalFingerprintCache(checkTab, cleaned).catch(() => null);
      if (cacheHit) {
        setCacheHitNote(
          `Matched cached SHA-256 reference fingerprint (${cacheHit.category}${cacheHit.is_demo ? ', demo entry' : ''}). Absence from cache never means safe.`,
        );
      }

      let res: AnalysisResult;
      if (useOffline) {
        res = analyzeOffline(checkTab, cleaned);
      } else {
        try {
          if (checkTab === 'message') {
            res = await api.analyzeMessage({ message: cleaned, sender: senderVal, is_demo: isDemo });
          } else if (checkTab === 'url') {
            res = await api.analyzeUrl({ url: cleaned, is_demo: isDemo });
          } else if (checkTab === 'vpa') {
            res = await api.analyzeVpa({ payload: cleaned, is_demo: isDemo });
          } else {
            res = await api.analyzeQrPayload({ payload: cleaned, is_demo: isDemo });
          }
          res.raw_input_for_highlight = cleaned;
        } catch (networkErr: any) {
          if (processingPref === 'online') throw networkErr;
          res = analyzeOffline(checkTab, cleaned);
          setError('Online backend unavailable — switched automatically to Offline Guardian (local browser analysis).');
        }
      }
      setMeasuredMs(Math.round((performance.now() - startedAt) * 10) / 10);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Analysis failed.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setProgressLabel('');
    }
  };

  const handleCheckClipboard = async () => {
    setError(null);
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      setError('Clipboard read API is unavailable in this browser. Paste manually with Ctrl+V / Cmd+V.');
      return;
    }
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt.trim()) {
        setError('Clipboard is empty.');
        return;
      }
      setClipboardPreview(txt.slice(0, 5000));
    } catch {
      setError('Clipboard permission denied. KAAVAL never reads your clipboard without explicit permission.');
    }
  };

  const handlePaste = async (setter: (v: string) => void) => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) setter(txt.slice(0, 5000));
    } catch {
      setError('Clipboard permission blocked. Please paste using Ctrl+V / Cmd+V.');
    }
  };

  const startCamera = async () => {
    setError(null);
    setCameraActive(true);
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode('kaaval-check-qr-reader');
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decoded) => {
            await stopCamera();
            setQrInput(decoded);
            await runCheck('qr', decoded, false);
          },
          () => {},
        );
      } catch (err: any) {
        setCameraActive(false);
        setError(err?.message || 'Camera unavailable. Upload a QR screenshot or paste a UPI URI instead.');
      }
    }, 80);
  };

  const decodeLocalQr = (file: File): Promise<string | null> =>
    new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(data.data, data.width, data.height);
        URL.revokeObjectURL(objUrl);
        resolve(code ? code.data : null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(null);
      };
      img.src = objUrl;
    });

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    setProgressLabel('Decoding QR locally in your browser...');
    try {
      // Decode locally first for maximum privacy
      const localDecoded = await decodeLocalQr(file);
      if (localDecoded) {
        setQrInput(localDecoded);
        await runCheck('qr', localDecoded, false);
        return;
      }
      if (!useOffline) {
        const serverRes = await api.analyzeQrUpload(file, false);
        setResult(serverRes);
        return;
      }
      throw new Error('Could not find a readable QR code in this image. Try a clearer PNG or JPG.');
    } catch (err: any) {
      setError(err?.message || 'QR image decoding failed.');
    } finally {
      setLoading(false);
      setProgressLabel('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const tabs: Array<{ id: CheckTab; label: string; icon: React.ComponentType<any> }> = [
    { id: 'message', label: 'Message', icon: MessageSquareWarning },
    { id: 'url', label: 'URL', icon: Link2 },
    { id: 'vpa', label: 'UPI ID / URI', icon: AtSign },
    { id: 'qr', label: 'QR Code', icon: QrCode },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header + Privacy Processing Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Check Payment Workspace</p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#101D35] dark:text-white">
            Before you pay, ask Kaaval.
          </h1>
          <p className="mt-1 text-sm text-[var(--k-text-muted)]">
            Never enter your UPI PIN, OTP, bank password, or card CVV here.
          </p>
        </div>

        <div className="inline-flex items-center rounded-xl border border-[var(--k-border)] bg-[var(--k-surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setUseOffline(true)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition ${
              useOffline
                ? 'bg-[#23845B] text-white'
                : 'text-[var(--k-text-muted)] hover:text-[var(--k-text)]'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" /> Offline (Local)
          </button>
          <button
            type="button"
            onClick={() => setUseOffline(false)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition ${
              !useOffline
                ? 'bg-[#087E83] text-white'
                : 'text-[var(--k-text-muted)] hover:text-[var(--k-text)]'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" /> Online (Backend)
          </button>
        </div>
      </div>

      {/* Segmented Input Workspace */}
      <div className="k-card p-5 sm:p-6 space-y-5">
        <div role="tablist" aria-label="Payment check input type" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  resetResults();
                  void stopCamera();
                }}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                  active
                    ? 'border-[#087E83] bg-[#087E83]/10 text-[#087E83] dark:text-[#62D4C8]'
                    : 'border-[var(--k-border)] bg-[var(--k-surface-muted)] text-[var(--k-text-muted)] hover:border-[#087E83]/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Privacy note before online check */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--k-surface-muted)] px-3.5 py-2.5 text-xs text-[var(--k-text-muted)]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#087E83]" />
            <span>
              {useOffline
                ? 'Offline Guardian active: analysis runs 100% inside your browser. Zero data is transmitted.'
                : 'Online analysis sends your input to your local KAAVAL API for TF-IDF pattern matching & scan history. Numeric PINs/OTPs are redacted and never sent to external AI.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCheckClipboard()}
            className="k-btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-[#087E83]" />
            Check Clipboard
          </button>
        </div>

        {sharedBanner && (
          <div className="rounded-xl border border-[#087E83]/30 bg-[#087E83]/8 px-4 py-2.5 text-xs text-[#066266] dark:text-[#62D4C8]">
            {sharedBanner}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#D99A32]/40 bg-[#D99A32]/10 px-4 py-3 text-xs text-[#8F600B] dark:text-[#F5C569]"
          >
            {error}
          </div>
        )}

        {clipboardPreview && (
          <div className="k-card-muted border border-[#087E83]/40 p-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#087E83]">
              Smart Clipboard Preview (review before analysing — nothing stored)
            </p>
            <p className="max-h-28 overflow-y-auto break-words text-xs text-[var(--k-text)]">{clipboardPreview}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const text = clipboardPreview;
                  if (text.trim().toLowerCase().startsWith('upi://')) {
                    setTab('vpa');
                    setVpaInput(text.trim());
                    void runCheck('vpa', text, false);
                  } else if (/^https?:\/\//i.test(text.trim())) {
                    setTab('url');
                    setUrlInput(text.trim());
                    void runCheck('url', text, false);
                  } else {
                    setTab('message');
                    setMessage(text);
                    void runCheck('message', text, false);
                  }
                }}
                className="k-btn-primary px-4 py-1.5 text-xs"
              >
                Analyse Clipboard Preview
              </button>
              <button
                type="button"
                onClick={() => setClipboardPreview(null)}
                className="k-btn-secondary px-3 py-1.5 text-xs"
              >
                Clear Preview
              </button>
            </div>
          </div>
        )}

        {/* Tab 1: Message */}
        {tab === 'message' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {DEMO_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setMessage(sc.message);
                    setSender(sc.sender);
                    void runCheck('message', sc.message, true, sc.sender);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    sc.tone === 'scam'
                      ? 'border-[#C94C50]/30 bg-[#C94C50]/6 text-[#9E2A2F] dark:text-red-200 hover:bg-[#C94C50]/12'
                      : 'border-[#23845B]/30 bg-[#23845B]/8 text-[#1B6B49] dark:text-[#6EE0AE] hover:bg-[#23845B]/15'
                  }`}
                >
                  {lang === 'ta' ? sc.labelTa : lang === 'tanglish' ? sc.labelTanglish : sc.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              maxLength={5000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-label="Suspicious message input"
              placeholder="Paste SMS, WhatsApp message, or payment instruction (English, தமிழ், or Tanglish)..."
              className="k-input w-full p-4 text-sm"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  placeholder="Optional sender ID / header"
                  className="k-input w-60 max-w-full px-3 py-2 text-xs"
                />
                <button type="button" onClick={() => void handlePaste(setMessage)} className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs">
                  <ClipboardPaste className="h-3.5 w-3.5" /> Paste
                </button>
                <button type="button" onClick={() => { setMessage(''); setSender(''); resetResults(); }} className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs">
                  <Eraser className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void runCheck('message', message, false)}
                className="k-btn-primary inline-flex items-center gap-2 px-6 text-sm disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? 'Analysing...' : 'Analyse Payment Message'}
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: URL */}
        {tab === 'url' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Suspicious KYC Link', val: 'http://sbi-kyc-verify-alert.xyz/update' },
                { label: 'Raw IP Link', val: 'http://192.168.10.55/upi-login' },
                { label: 'Official HDFC Bank', val: 'https://www.hdfcbank.com/' },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => { setUrlInput(d.val); void runCheck('url', d.val, true); }}
                  className="rounded-full border border-[var(--k-border)] bg-[var(--k-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--k-text)] hover:border-[#087E83]"
                >
                  Example: {d.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                aria-label="URL to inspect"
                placeholder="https://example.com/verify"
                className="k-input flex-1 px-4 py-3 font-mono text-sm"
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => void runCheck('url', urlInput, false)}
                className="k-btn-primary inline-flex items-center justify-center gap-2 px-6 text-sm"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Inspect URL
              </button>
            </div>
            <p className="text-xs text-[var(--k-text-muted)]">
              SSRF-safe static check: KAAVAL never opens or visits suspicious links.
            </p>
          </div>
        )}

        {/* Tab 3: UPI ID / URI */}
        {tab === 'vpa' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Standard Shop VPA', val: 'campuscafe@okaxis' },
                { label: 'Collect Request URI', val: 'upi://collect?pa=buyerverify@upi&pn=Unknown&am=15000&cu=INR' },
                { label: 'Refund Trick URI', val: 'upi://pay?pa=refund-desk@fakeupi&pn=RefundDesk&am=4999&cu=INR&tn=Enter%20PIN%20for%20refund' },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => { setVpaInput(d.val); void runCheck('vpa', d.val, true); }}
                  className="rounded-full border border-[var(--k-border)] bg-[var(--k-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--k-text)] hover:border-[#087E83]"
                >
                  Example: {d.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={vpaInput}
                onChange={(e) => setVpaInput(e.target.value)}
                aria-label="UPI ID or payment URI"
                placeholder="shopname@okaxis or upi://pay?pa=..."
                className="k-input flex-1 px-4 py-3 font-mono text-sm"
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => void runCheck('vpa', vpaInput, false)}
                className="k-btn-primary inline-flex items-center justify-center gap-2 px-6 text-sm"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Check UPI ID
              </button>
            </div>
            <p className="text-xs text-[var(--k-text-muted)]">
              An unfamiliar UPI ID format alone does not confirm fraud. Always verify the registered name shown in your UPI app.
            </p>
          </div>
        )}

        {/* Tab 4: QR Code */}
        {tab === 'qr' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              {!cameraActive ? (
                <button type="button" onClick={() => void startCamera()} className="k-btn-primary inline-flex items-center gap-2 px-5 text-xs">
                  <Camera className="h-4 w-4" /> Scan with Camera
                </button>
              ) : (
                <button type="button" onClick={() => void stopCamera()} className="k-btn-secondary inline-flex items-center gap-2 border-[#C94C50] px-5 text-xs text-[#C94C50]">
                  <CameraOff className="h-4 w-4" /> Stop Camera
                </button>
              )}
              <label className="k-btn-secondary inline-flex cursor-pointer items-center gap-2 px-5 text-xs">
                <Upload className="h-4 w-4 text-[#087E83]" /> Upload QR Image (Decoded Locally)
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleQrFile} />
              </label>
            </div>

            {cameraActive && (
              <div className="overflow-hidden rounded-xl border border-[#087E83] bg-black p-2">
                <div id="kaaval-check-qr-reader" className="w-full" />
              </div>
            )}

            <textarea
              rows={2}
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Or paste decoded QR / UPI payload here..."
              className="k-input w-full p-3 font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const demo = 'upi://pay?pa=refund-desk@fakeupi&pn=RefundSupport&am=4999&cu=INR&tn=Enter%20UPI%20PIN%20to%20claim%20refund';
                  setQrInput(demo);
                  void runCheck('qr', demo, true);
                }}
                className="k-btn-secondary px-3 py-1.5 text-xs"
              >
                Example: Suspicious Refund QR
              </button>
              <button
                type="button"
                disabled={loading || !qrInput.trim()}
                onClick={() => void runCheck('qr', qrInput, false)}
                className="k-btn-primary px-5 py-2 text-xs disabled:opacity-50"
              >
                Inspect QR Payload
              </button>
            </div>
          </div>
        )}

        {progressLabel && (
          <div className="flex items-center gap-2 text-xs font-medium text-[#087E83]">
            <Loader2 className="h-4 w-4 animate-spin" /> {progressLabel}
          </div>
        )}
      </div>

      {/* Decoded UPI Parameters when available */}
      {result?.metadata?.upi_params && (
        <div className="k-card p-5">
          <h3 className="mb-3 text-sm font-bold text-[var(--k-text)]">Decoded UPI Parameters (Never Initiates Payment)</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="k-card-muted p-3">
              <p className="text-[var(--k-text-muted)]">Payee VPA (pa)</p>
              <p className="mt-1 break-all font-mono font-semibold text-[#087E83]">{result.metadata.upi_params.pa || '—'}</p>
            </div>
            <div className="k-card-muted p-3">
              <p className="text-[var(--k-text-muted)]">Payee Name (pn)</p>
              <p className="mt-1 font-semibold text-[var(--k-text)]">{result.metadata.upi_params.pn || 'Not specified'}</p>
            </div>
            <div className="k-card-muted p-3">
              <p className="text-[var(--k-text-muted)]">Amount (am / cu)</p>
              <p className="mt-1 font-mono font-semibold text-[var(--k-text)]">
                {result.metadata.upi_params.am ? `${result.metadata.upi_params.cu || 'INR'} ${result.metadata.upi_params.am}` : 'Open amount'}
              </p>
            </div>
            <div className="k-card-muted p-3">
              <p className="text-[var(--k-text-muted)]">Note (tn)</p>
              <p className="mt-1 text-[var(--k-text)]">{result.metadata.upi_params.tn || 'None'}</p>
            </div>
          </div>
        </div>
      )}

      {measuredMs !== null && result && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--k-text-muted)]">
          <span className="font-mono">Measured analysis time: {measuredMs} ms</span>
          {cacheHitNote && <span className="text-[#9E2A2F] dark:text-red-300 font-medium">{cacheHitNote}</span>}
        </div>
      )}

      {result && <AnalysisResultPanel result={result} onScanAnother={resetResults} />}
    </div>
  );
}
