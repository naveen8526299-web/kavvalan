import React, { useEffect, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Flag,
  HelpCircle,
  Loader2,
  MapPin,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Store,
  Upload,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { analyzeOffline } from '../services/offlineAnalyzer';

function runLocalTrustFallback(
  rawPayload: string,
  expectedMerchantName: string,
  expectedAmountStr: string,
  userCoords: { lat: number; lng: number; acc: number } | null,
  mLatStr: string,
  mLngStr: string,
  merchantAddress: string,
) {
  const nowIso = new Date().toISOString();
  const raw = rawPayload.trim();
  let pa = '';
  let pn = '';
  let am = '';
  let cu = 'INR';
  let tn = '';
  let tr = '';
  let upiAction = 'unknown';

  if (raw.toLowerCase().startsWith('upi://')) {
    try {
      const u = new URL(raw);
      upiAction = (u.hostname || u.pathname.replace(/^\/+/, '') || 'pay').toLowerCase();
      pa = u.searchParams.get('pa') || '';
      pn = u.searchParams.get('pn') || '';
      am = u.searchParams.get('am') || '';
      cu = (u.searchParams.get('cu') || 'INR').toUpperCase();
      tn = u.searchParams.get('tn') || '';
      tr = u.searchParams.get('tr') || '';
    } catch {
      // malformed URI
    }
  } else if (raw.includes('@') && !raw.includes(' ')) {
    pa = raw;
    upiAction = 'pay';
  }

  const offlineCheck = analyzeOffline(raw.toLowerCase().startsWith('upi://') ? 'qr' : 'vpa', raw);
  const amNum = am ? parseFloat(am) : NaN;
  const expNum = expectedAmountStr ? parseFloat(expectedAmountStr) : NaN;

  const deceptive = /refund|cashback|prize|lottery|enter\s*pin|verify\s*pin/i.test(tn) || upiAction === 'collect';
  const qrStatus: TrustStatus = deceptive
    ? 'SUSPICIOUS'
    : !pa || !pa.includes('@')
      ? 'MISMATCH'
      : pn
        ? 'MATCHED'
        : 'PARTIALLY_VERIFIED';

  const mismatches: Array<{ type: string; severity: string; message: string }> = [];
  if (expectedMerchantName && pn) {
    const en = expectedMerchantName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const pnn = pn.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (en && pnn && !en.includes(pnn) && !pnn.includes(en)) {
      mismatches.push({
        type: 'name_mismatch',
        severity: 'high',
        message: `Expected shop '${expectedMerchantName}' does not match QR display name '${pn}'.`,
      });
    }
  }
  if (!Number.isNaN(expNum) && !Number.isNaN(amNum) && Math.abs(expNum - amNum) > 0.01) {
    mismatches.push({
      type: 'amount_mismatch',
      severity: 'high',
      message: `Expected amount ${cu} ${expNum.toFixed(2)} differs from encoded QR amount ${cu} ${amNum.toFixed(2)}.`,
    });
  }
  if (expectedMerchantName && pa && pa.split('@')[0].includes('.')) {
    mismatches.push({
      type: 'unexpected_personal_account',
      severity: 'medium',
      message: 'The UPI ID format resembles an individual handle rather than a verified business handle.',
    });
  }
  mismatches.push({
    type: 'unverified_recipient',
    severity: 'info',
    message: 'Beneficiary identity could not be independently verified (running static browser fallback).',
  });
  if (qrStatus === 'SUSPICIOUS') {
    mismatches.push({
      type: 'suspicious_qr_payload',
      severity: 'critical',
      message: 'QR payload contains deceptive wording or a collect request instruction.',
    });
  }

  // Haversine distance when both coordinates supplied
  let locStatus: TrustStatus = 'UNVERIFIED';
  let locReason = 'Location not verified.';
  let distMeters: number | null = null;
  const mLat = mLatStr ? parseFloat(mLatStr) : NaN;
  const mLng = mLngStr ? parseFloat(mLngStr) : NaN;
  if (userCoords && !Number.isNaN(mLat) && !Number.isNaN(mLng)) {
    const r = 6371000;
    const p1 = (userCoords.lat * Math.PI) / 180;
    const p2 = (mLat * Math.PI) / 180;
    const dp = ((mLat - userCoords.lat) * Math.PI) / 180;
    const dl = ((mLng - userCoords.lng) * Math.PI) / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    distMeters = Math.round(2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    if (userCoords.acc > 200) {
      locStatus = 'PARTIALLY_VERIFIED';
      locReason = `Distance is ~${distMeters} m, but GPS accuracy is coarse (±${Math.round(userCoords.acc)} m).`;
    } else if (distMeters <= 500) {
      locStatus = 'MATCHED';
      locReason = `Within 500 m threshold (~${distMeters} m away, ±${Math.round(userCoords.acc)} m accuracy).`;
    } else {
      locStatus = 'MISMATCH';
      locReason = `Current location is ~${distMeters} m from reference address (threshold 500 m).`;
    }
  }

  return {
    critical_warning: mismatches.some((m) => m.severity === 'critical') || offlineCheck.risk_tier === 'HIGH',
    checks: [
      { key: 'beneficiary_identity', title: 'Beneficiary Identity', status: 'UNVERIFIED' as TrustStatus, detail: 'Beneficiary identity could not be independently verified.', source: 'authorised_psp_adapter' },
      { key: 'merchant_verification', title: 'Merchant Verification', status: 'UNVERIFIED' as TrustStatus, detail: 'No authorised acquiring bank or PSP integration is connected.', source: 'authorised_psp_adapter' },
      { key: 'business_registration', title: 'Business Registration', status: 'UNVERIFIED' as TrustStatus, detail: 'Business/GST registration lookup is not connected to an official provider.', source: 'official_registry_adapter' },
      { key: 'location_match', title: 'Location Match', status: locStatus, detail: locReason, source: distMeters !== null ? 'browser_gps_haversine' : 'none' },
      { key: 'qr_integrity', title: 'QR Integrity', status: qrStatus, detail: qrStatus === 'SUSPICIOUS' ? 'QR payload contains deceptive wording or a collect request instruction.' : 'UPI QR syntax checked locally in browser. Display name is self-declared, not authenticated.', source: 'local_browser_validator' },
      { key: 'scam_reputation', title: 'Scam Reputation', status: 'UNKNOWN' as TrustStatus, detail: 'Backend reputation DB unavailable in static preview. Remember: no known report does NOT mean safe.', source: 'offline_fallback' },
    ],
    merchant_profile: {
      display_name_encoded: pn || null,
      display_name_is_verified: false,
      beneficiary_name_verified: null,
      registered_business_name: null,
      upi_id: pa || null,
      amount: am || null,
      currency: cu,
      transaction_note: tn || null,
      transaction_reference: tr || null,
      payment_action: upiAction,
      address_public: merchantAddress || null,
      is_verified_payment_merchant: false,
      is_verified_business: false,
      last_checked_at: nowIso,
    },
    location: {
      verified: locStatus === 'MATCHED',
      status: locStatus,
      distance_meters: distMeters,
      caveat: 'GPS differences can occur indoors, with multiple branches, delivery merchants, or relocated shops. Never treat distance alone as proof of fraud.',
    },
    mismatches,
    upi_handoff_allowed: Boolean(pa && pa.includes('@') && (upiAction === 'pay' || upiAction === '')),
    handoff_warning: 'Before approving in Google Pay, PhonePe, Paytm, or BHIM, independently verify the final beneficiary name and exact amount on the official app confirmation screen. KAAVAL never overlays payment apps, enters PINs, or blocks transactions.',
    checked_at: nowIso,
  };
}

type TrustStatus =
  | 'VERIFIED'
  | 'MATCHED'
  | 'PARTIALLY_VERIFIED'
  | 'UNVERIFIED'
  | 'MISMATCH'
  | 'SUSPICIOUS'
  | 'UNKNOWN';

const STATUS_STYLE: Record<TrustStatus, string> = {
  VERIFIED: 'bg-[#23845B]/12 text-[#1B6B49] dark:text-[#65E5CF] border-[#23845B]/35',
  MATCHED: 'bg-[#087E83]/12 text-[#066266] dark:text-[#65E5CF] border-[#087E83]/35',
  PARTIALLY_VERIFIED: 'bg-[#E6A23C]/16 text-[#8F600B] dark:text-[#F5C569] border-[#E6A23C]/40',
  UNVERIFIED: 'bg-[#E7ECEF] text-[#526277] dark:bg-white/10 dark:text-slate-300 border-[#DCE3E8] dark:border-white/15',
  MISMATCH: 'bg-[#D94E58]/14 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#D94E58]/40',
  SUSPICIOUS: 'bg-[#D94E58]/18 text-[#9E2A2F] dark:text-[#FCA5A5] border-[#D94E58]/50',
  UNKNOWN: 'bg-[#8B63D9]/12 text-[#5D3AA3] dark:text-[#C4B5FD] border-[#8B63D9]/35',
};

const CHECK_ACCENT: Record<string, { color: string; icon: React.ComponentType<any> }> = {
  beneficiary_identity: { color: '#087E83', icon: UserCheck },
  merchant_verification: { color: '#A63356', icon: Store },
  business_registration: { color: '#8B63D9', icon: Building2 },
  location_match: { color: '#2864D7', icon: MapPin },
  qr_integrity: { color: '#087E83', icon: QrCode },
  scam_reputation: { color: '#D94E58', icon: ShieldAlert },
};

export function TrustScanPage() {
  const [payload, setPayload] = useState('');
  const [expectedName, setExpectedName] = useState('');
  const [expectedAmount, setExpectedAmount] = useState('');
  const [merchantAddress, setMerchantAddress] = useState('');
  const [merchantLat, setMerchantLat] = useState('');
  const [merchantLng, setMerchantLng] = useState('');

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [providers, setProviders] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<any | null>(null);

  const [showHandoff, setShowHandoff] = useState(false);
  const [showAppeal, setShowAppeal] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [appealMsg, setAppealMsg] = useState<string | null>(null);

  useEffect(() => {
    api.trustScanProviders().then(setProviders).catch(() => {
      setProviders({
        beneficiary_verification: { configured: false, status: 'UNAVAILABLE' },
        business_gst_registration: { configured: false, status: 'UNAVAILABLE' },
      });
    });
  }, []);

  const requestLocationOnce = () => {
    setLocMsg('Requesting one-time approximate location with your consent...');
    if (!navigator.geolocation) {
      setLocMsg('Location API is unavailable in this browser. Location will remain UNVERIFIED.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: pos.coords.accuracy,
        });
        setLocMsg(`One-time GPS captured (±${Math.round(pos.coords.accuracy)} m accuracy). Not tracked continuously.`);
      },
      () => {
        setLocMsg('Location permission denied or unavailable. Location remains UNVERIFIED.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded) {
          setPayload(decoded.data);
          setError(null);
        } else {
          setError('No readable QR code found in the uploaded image.');
        }
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const runVerify = async (override?: {
    payload: string;
    expectedName?: string;
    expectedAmount?: string;
    merchantLat?: string;
    merchantLng?: string;
    merchantAddress?: string;
  }) => {
    const p = (override?.payload ?? payload).trim();
    if (p.length < 3) {
      setError('Enter a UPI QR payload or UPI ID to verify.');
      return;
    }
    setLoading(true);
    setError(null);
    setAppealMsg(null);
    try {
      const amtStr = override?.expectedAmount ?? expectedAmount;
      const mLatStr = override?.merchantLat ?? merchantLat;
      const mLngStr = override?.merchantLng ?? merchantLng;
      try {
        const res = await api.trustScanVerify({
          payload: p,
          expected_merchant_name: override?.expectedName ?? expectedName,
          expected_amount: amtStr ? Number(amtStr) : undefined,
          user_lat: userCoords?.lat,
          user_lng: userCoords?.lng,
          gps_accuracy_meters: userCoords?.acc,
          merchant_lat: mLatStr ? Number(mLatStr) : undefined,
          merchant_lng: mLngStr ? Number(mLngStr) : undefined,
          merchant_address: override?.merchantAddress ?? merchantAddress,
          distance_threshold_meters: 500,
        });
        setReport(res);
      } catch {
        // Static deployment / offline fallback — honestly keeps PSP/GST/Reputation unverified/unknown
        const localRes = runLocalTrustFallback(
          p,
          override?.expectedName ?? expectedName,
          amtStr,
          userCoords,
          mLatStr,
          mLngStr,
          override?.merchantAddress ?? merchantAddress,
        );
        setReport(localRes);
      }
    } catch (err: any) {
      setError(err?.message || 'Trust Scan verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const submitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.trustScanAppeal({
        identifier: report?.merchant_profile?.upi_id || payload,
        reason: appealReason,
      });
      setAppealMsg(res.message);
      setAppealReason('');
      setShowAppeal(false);
    } catch (err: any) {
      setAppealMsg(err?.message || 'Could not submit appeal.');
    }
  };

  const mp = report?.merchant_profile;

  return (
    <div className="space-y-6">
      {/* Colourful KAAVAL 2.0 Hero Banner */}
      <div className="overflow-hidden rounded-2xl bg-[#10233F] dark:bg-gradient-to-r dark:from-[#0B241B] dark:via-[#163B2D] dark:to-[#7B1E3A] text-white shadow-lg">
        <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2 lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#65D4C8]/15 dark:bg-[#C4A5F5]/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#65E5CF] dark:text-[#E2D4FB]">
              <ShieldCheck className="h-3.5 w-3.5" /> KAAVAL 2.0 · Trust Scan
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Verify the shop. Verify the payment. Then decide.
            </h1>
            <p className="max-w-2xl text-sm text-slate-300 leading-relaxed">
              Six independent verification checks — never one misleading trust score. Distinguishes verified authoritative data from unverified or unavailable checks.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-[11px] lg:col-span-4">
            <div className="rounded-xl bg-[#087E83]/25 px-3 py-2 font-semibold text-[#65E5CF]">Identity · Teal</div>
            <div className="rounded-xl bg-[#2864D7]/30 px-3 py-2 font-semibold text-blue-200">Location · Blue</div>
            <div className="rounded-xl bg-[#8B63D9]/30 px-3 py-2 font-semibold text-violet-200">Business · Violet</div>
            <div className="rounded-xl bg-[#D94E58]/30 px-3 py-2 font-semibold text-rose-200">Reputation · Red</div>
          </div>
        </div>
      </div>

      {/* Live Provider Honesty Status Bar */}
      {providers && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 text-xs">
          {[
            ['Authorised PSP API', providers.beneficiary_verification?.configured ? 'Connected' : 'Not Connected (UNVERIFIED)', '#087E83'],
            ['GST / Business API', providers.business_gst_registration?.configured ? 'Connected' : 'Not Connected (UNVERIFIED)', '#8B63D9'],
            ['Location Distance Engine', 'Ready (Consent-Based)', '#2864D7'],
            ['Scam Reputation DB', 'Active (Local SQLite)', '#23845B'],
          ].map(([label, state, col]) => (
            <div key={String(label)} className="k-card p-3.5 flex items-start gap-2.5">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: String(col) }} />
              <div>
                <p className="font-bold text-[var(--k-text)]">{label}</p>
                <p className="text-[11px] text-[var(--k-text-muted)]">{state}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Input Card */}
      <div className="k-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--k-text)]">Scan or Enter Merchant Payment Details</h2>
          <label className="k-btn-secondary inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs">
            <Upload className="h-3.5 w-3.5 text-[#087E83]" /> Upload QR Image
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleQrUpload} />
          </label>
        </div>

        {/* Instant Test Scenarios */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const ex = 'upi://pay?pa=annapoorna.shop@okaxis&pn=Annapoorna%20Sweets&am=250&cu=INR&tn=Counter%20Bill';
              setPayload(ex);
              setExpectedName('Annapoorna Sweets');
              setExpectedAmount('250');
              setMerchantAddress('RS Puram, Coimbatore');
              setMerchantLat('11.0168');
              setMerchantLng('76.9558');
              void runVerify({ payload: ex, expectedName: 'Annapoorna Sweets', expectedAmount: '250', merchantLat: '11.0168', merchantLng: '76.9558', merchantAddress: 'RS Puram, Coimbatore' });
            }}
            className="rounded-full border border-[#087E83]/35 bg-[#087E83]/8 px-3 py-1.5 text-xs font-medium text-[#066266] dark:text-[#65E5CF]"
          >
            Demo: Matching Shop QR
          </button>
          <button
            type="button"
            onClick={() => {
              const ex = 'upi://pay?pa=ramesh.personal@okaxis&pn=PersonalUser&am=1499&cu=INR&tn=Claim%20refund%20enter%20PIN';
              setPayload(ex);
              setExpectedName('Coimbatore Electronics');
              setExpectedAmount('199');
              setMerchantAddress('');
              setMerchantLat('');
              setMerchantLng('');
              void runVerify({
                payload: ex,
                expectedName: 'Coimbatore Electronics',
                expectedAmount: '199',
                merchantAddress: '',
                merchantLat: '',
                merchantLng: '',
              });
            }}
            className="rounded-full border border-[#D94E58]/40 bg-[#D94E58]/10 px-3 py-1.5 text-xs font-medium text-[#9E2A2F] dark:text-rose-200"
          >
            Demo: Name &amp; Amount Mismatch QR
          </button>
        </div>

        <textarea
          rows={2}
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          placeholder="upi://pay?pa=merchant@bank&pn=ShopName&am=250&cu=INR  OR  merchant@bank"
          className="k-input w-full p-3.5 font-mono text-xs"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            value={expectedName}
            onChange={(e) => setExpectedName(e.target.value)}
            placeholder="Expected shop name (optional)"
            className="k-input px-3 py-2.5 text-xs"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={expectedAmount}
            onChange={(e) => setExpectedAmount(e.target.value)}
            placeholder="Expected amount INR (optional)"
            className="k-input px-3 py-2.5 text-xs"
          />
          <input
            type="text"
            value={merchantAddress}
            onChange={(e) => setMerchantAddress(e.target.value)}
            placeholder="Reference address (optional)"
            className="k-input px-3 py-2.5 text-xs"
          />
          <button
            type="button"
            onClick={requestLocationOnce}
            className="k-btn-secondary inline-flex items-center justify-center gap-1.5 px-3 text-xs border-[#2864D7]/40 text-[#2864D7] dark:text-blue-300"
          >
            <MapPin className="h-3.5 w-3.5" />
            {userCoords ? 'Refresh My GPS' : 'Verify Location (Consent)'}
          </button>
        </div>

        {locMsg && <p className="text-xs text-[#2864D7] dark:text-blue-300">{locMsg}</p>}
        {error && <p role="alert" className="rounded-xl bg-[#D94E58]/10 px-3.5 py-2.5 text-xs text-[#9E2A2F] dark:text-rose-200">{error}</p>}

        <button
          type="button"
          disabled={loading}
          onClick={() => void runVerify()}
          className="k-btn-primary inline-flex w-full items-center justify-center gap-2 text-sm sm:w-auto sm:px-8"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? 'Running 6 Checks...' : 'Run Merchant Trust Scan'}
        </button>
      </div>

      {/* Merchant Trust Report */}
      {report && (
        <div className="space-y-5">
          {report.critical_warning && (
            <div className="flex items-start gap-3 rounded-2xl border-2 border-[#D94E58] bg-[#D94E58]/10 p-5 text-[#9E2A2F] dark:text-rose-200">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
              <div>
                <p className="text-base font-extrabold">Critical Payment Warning — Stop &amp; Verify</p>
                <p className="mt-1 text-xs">One or more serious identity, payload, or reputation issues were detected.</p>
              </div>
            </div>
          )}

          {/* Merchant Profile Header */}
          <div className="k-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--k-border)] pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--k-text-muted)]">Merchant Trust Report</p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#10233F] dark:text-white">
                  {mp.beneficiary_name_verified || mp.display_name_encoded || 'Awaiting real merchant lookup'}
                </h2>
                <p className="mt-1 font-mono text-xs text-[#087E83]">
                  {mp.upi_id || 'No UPI ID encoded'} ·{' '}
                  {mp.is_verified_payment_merchant ? 'Verified Payment Merchant' : 'Not independently verified'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {report.upi_handoff_allowed && (
                  <button
                    type="button"
                    onClick={() => setShowHandoff(true)}
                    className="k-btn-navy inline-flex items-center gap-1.5 px-4 text-xs"
                  >
                    Open UPI App (Review First) <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAppeal((v) => !v)}
                  className="k-btn-secondary inline-flex items-center gap-1.5 px-3 text-xs"
                >
                  <Flag className="h-3.5 w-3.5" /> Appeal False Report
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="k-card-muted p-3">
                <p className="text-[var(--k-text-muted)]">Encoded Amount</p>
                <p className="mt-1 font-mono font-bold text-[var(--k-text)]">{mp.amount ? `${mp.currency} ${mp.amount}` : 'Open'}</p>
              </div>
              <div className="k-card-muted p-3">
                <p className="text-[var(--k-text-muted)]">Payment Direction</p>
                <p className="mt-1 font-semibold uppercase text-[var(--k-text)]">{mp.payment_action}</p>
              </div>
              <div className="k-card-muted p-3">
                <p className="text-[var(--k-text-muted)]">Encoded Note</p>
                <p className="mt-1 truncate text-[var(--k-text)]">{mp.transaction_note || 'None'}</p>
              </div>
              <div className="k-card-muted p-3">
                <p className="text-[var(--k-text-muted)]">Public Address</p>
                <p className="mt-1 truncate text-[var(--k-text)]">{mp.address_public || 'Unavailable'}</p>
              </div>
            </div>

            {appealMsg && <p className="text-xs font-medium text-[#087E83]">{appealMsg}</p>}
            {showAppeal && (
              <form onSubmit={submitAppeal} className="k-card-muted p-4 space-y-2">
                <p className="text-xs font-bold text-[var(--k-text)]">Submit False-Report Appeal</p>
                <input
                  type="text"
                  required
                  minLength={10}
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder="Explain why this identifier belongs to a legitimate merchant..."
                  className="k-input w-full px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button type="submit" className="k-btn-primary px-4 py-1.5 text-xs">Submit Appeal</button>
                  <button type="button" onClick={() => setShowAppeal(false)} className="k-btn-secondary px-3 py-1.5 text-xs">Cancel</button>
                </div>
              </form>
            )}
          </div>

          {/* 6 Independent Verification Status Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {report.checks.map((c: any) => {
              const meta = CHECK_ACCENT[c.key] || { color: '#087E83', icon: HelpCircle };
              const Icon = meta.icon;
              const status = c.status as TrustStatus;
              return (
                <div key={c.key} className="k-card p-5 space-y-2.5" style={{ borderTop: `3px solid ${meta.color}` }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" style={{ color: meta.color }} />
                      <h3 className="text-sm font-bold text-[var(--k-text)]">{c.title}</h3>
                    </div>
                    <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[status] || STATUS_STYLE.UNKNOWN}`}>
                      {status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--k-text-muted)]">{c.detail}</p>
                  <p className="font-mono text-[10px] text-[var(--k-text-muted)] opacity-75">Source: {c.source}</p>
                </div>
              );
            })}
          </div>

          {/* Payment Mismatch List */}
          <div className="k-card p-6 space-y-3">
            <h3 className="text-base font-bold text-[var(--k-text)]">Payment Mismatch &amp; Notice Findings ({report.mismatches.length})</h3>
            {report.mismatches.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-[#23845B]">
                <CheckCircle2 className="h-4 w-4" /> No mismatches detected among the available fields. Still verify inside your official UPI app.
              </p>
            ) : (
              <div className="space-y-2">
                {report.mismatches.map((m: any, idx: number) => (
                  <div key={idx} className="k-card-muted flex items-start justify-between gap-3 p-3.5 text-xs">
                    <span className="text-[var(--k-text)]">{m.message}</span>
                    <span className="shrink-0 rounded-full bg-black/5 px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--k-text-muted)]">
                      {m.severity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Location Caveat */}
          <div className="k-card p-5 text-xs text-[var(--k-text-muted)] space-y-1">
            <p className="font-bold text-[#2864D7] dark:text-blue-300">Location &amp; Verification Notice</p>
            <p>{report.location.caveat}</p>
            <p className="font-medium text-[var(--k-text)]">
              A shop’s existence, a valid UPI ID, and an officially verified merchant identity are three separate facts. KAAVAL checks each independently.
            </p>
          </div>
        </div>
      )}

      {/* Safe UPI Handoff Confirmation Dialog */}
      {showHandoff && mp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10233F]/60 p-4 backdrop-blur-xs">
          <div className="k-card max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-[#10233F] dark:text-white">Review Before Opening UPI App</h3>
            <div className="k-card-muted p-4 space-y-1.5 text-xs">
              <p><strong>UPI ID:</strong> <span className="font-mono">{mp.upi_id}</span></p>
              <p><strong>Encoded Name (unverified):</strong> {mp.display_name_encoded || 'Not specified'}</p>
              <p><strong>Amount:</strong> {mp.amount ? `${mp.currency} ${mp.amount}` : 'Open amount'}</p>
              <p><strong>Note:</strong> {mp.transaction_note || 'None'}</p>
            </div>
            <p className="text-xs leading-relaxed text-[#9E2A2F] dark:text-rose-200">{report.handoff_warning}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setShowHandoff(false)} className="k-btn-secondary px-4 text-xs">Cancel</button>
              <a
                href={`upi://pay?pa=${encodeURIComponent(mp.upi_id || '')}&pn=${encodeURIComponent(mp.display_name_encoded || '')}${mp.amount ? `&am=${encodeURIComponent(mp.amount)}` : ''}&cu=${encodeURIComponent(mp.currency || 'INR')}`}
                onClick={() => setShowHandoff(false)}
                className="k-btn-primary inline-flex items-center gap-1.5 px-4 text-xs"
              >
                Open Supported UPI App <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
