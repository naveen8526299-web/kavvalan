import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Info, Loader2, QrCode, Upload } from 'lucide-react';
import { api } from '../services/api';
import { AnalysisResult } from '../types';
import { AnalysisResultPanel } from '../components/AnalysisResultPanel';

const DEMO_UPI_URIS = [
  {
    label: 'Suspicious Refund QR',
    uri: 'upi://pay?pa=refund-desk@fakeupi&pn=RefundSupport&am=4999&cu=INR&tn=Enter%20UPI%20PIN%20to%20claim%20refund',
  },
  {
    label: 'Collect Request QR',
    uri: 'upi://collect?pa=buyerverify@upi&pn=Unknown&am=15000&cu=INR&tn=Account%20verification',
  },
  {
    label: 'Standard Campus Cafe QR',
    uri: 'upi://pay?pa=campuscafe@okaxis&pn=CampusCafe&am=85&cu=INR&tn=Tea%20and%20snacks',
  },
];

export function QrScannerPage() {
  const [payloadText, setPayloadText] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [decodedPreview, setDecodedPreview] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const analyzePayload = async (raw: string, isDemo = false) => {
    setLoading(true);
    setError(null);
    setDecodedPreview(raw);
    try {
      const res = await api.analyzeQrPayload({ payload: raw, is_demo: isDemo });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Could not analyze QR payload.');
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setError(null);
    setCameraActive(true);
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode('kaaval-qr-reader');
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            await stopCamera();
            setPayloadText(decodedText);
            await analyzePayload(decodedText, false);
          },
          () => {
            // ignore per-frame decode misses
          },
        );
      } catch (err: any) {
        setCameraActive(false);
        setError(
          err?.message ||
            'Camera access is unavailable or denied. Please upload a QR image or paste a UPI URI instead.',
        );
      }
    }, 100);
  };

  const decodeFileInBrowser = (file: File): Promise<string | null> =>
    new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(url);
        resolve(code ? code.data : null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Try fast backend OpenCV decode first; fallback to client jsQR if needed
      try {
        const res = await api.analyzeQrUpload(file, false);
        setResult(res);
        setDecodedPreview(
          res.metadata?.upi_params
            ? JSON.stringify(res.metadata.upi_params)
            : res.metadata?.decoded_preview || 'Decoded from uploaded image',
        );
        return;
      } catch {
        const browserDecoded = await decodeFileInBrowser(file);
        if (!browserDecoded) {
          throw new Error('No readable QR code found in the uploaded image. Try a clearer PNG or JPG screenshot.');
        }
        setPayloadText(browserDecoded);
        await analyzePayload(browserDecoded, false);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to decode QR image.');
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const upiParams = result?.metadata?.upi_params;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">Safe Payment URI Inspection</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <QrCode className="h-7 w-7 text-cyan-400" />
          QR &amp; UPI Code Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Scan using your camera, upload a QR screenshot, or paste a UPI URI to inspect payee details before paying.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 text-xs text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <span>
          KAAVAL never initiates payments. Decoding a QR code does NOT prove a merchant is legitimate, and an unfamiliar UPI ID format alone is not proof of fraud.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Camera & Upload */}
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Camera Scan or Image Upload</h2>
          <div className="flex flex-wrap gap-3">
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
              >
                <Camera className="h-4 w-4" />
                Start Camera Scan
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-200"
              >
                <CameraOff className="h-4 w-4" />
                Stop Camera
              </button>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/40">
              <Upload className="h-4 w-4 text-cyan-400" />
              Upload QR Image (PNG/JPG/WEBP)
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>
          </div>

          {cameraActive && (
            <div className="overflow-hidden rounded-xl border border-cyan-400/30 bg-black p-2">
              <div id="kaaval-qr-reader" className="w-full" />
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Decoding and inspecting QR code...
            </div>
          )}
        </div>

        {/* Manual URI / Demo Scenarios */}
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Inspect UPI URI or Try Demo</h2>
          <div className="flex flex-wrap gap-2">
            {DEMO_UPI_URIS.map((d) => (
              <button
                key={d.label}
                type="button"
                onClick={() => {
                  setPayloadText(d.uri);
                  void analyzePayload(d.uri, true);
                }}
                className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/45 hover:bg-cyan-400/10"
              >
                {d.label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            placeholder="upi://pay?pa=merchant@bank&pn=ShopName&am=500&cu=INR"
            className="w-full rounded-xl border border-white/12 bg-[#070D1C] p-3 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />

          <button
            type="button"
            disabled={loading || !payloadText.trim()}
            onClick={() => void analyzePayload(payloadText.trim(), false)}
            className="w-full rounded-xl bg-cyan-400/15 border border-cyan-400/35 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25 disabled:opacity-50"
          >
            Inspect QR Payload
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {upiParams && (
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-semibold text-white">Decoded UPI Payment Parameters</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg bg-[#070D1C] p-3">
              <p className="text-slate-400">Payee VPA (pa)</p>
              <p className="mt-1 break-all font-mono text-cyan-300">{upiParams.pa || '—'}</p>
            </div>
            <div className="rounded-lg bg-[#070D1C] p-3">
              <p className="text-slate-400">Payee Name (pn)</p>
              <p className="mt-1 text-white">{upiParams.pn || 'Not specified'}</p>
            </div>
            <div className="rounded-lg bg-[#070D1C] p-3">
              <p className="text-slate-400">Amount (am / cu)</p>
              <p className="mt-1 font-mono text-white">
                {upiParams.am ? `${upiParams.cu || 'INR'} ${upiParams.am}` : 'Open amount'}
              </p>
            </div>
            <div className="rounded-lg bg-[#070D1C] p-3">
              <p className="text-slate-400">Note (tn)</p>
              <p className="mt-1 text-slate-200">{upiParams.tn || 'None'}</p>
            </div>
          </div>
          {decodedPreview && (
            <p className="mt-3 truncate font-mono text-[11px] text-slate-500">Raw decoded: {decodedPreview}</p>
          )}
        </div>
      )}

      {result && <AnalysisResultPanel result={result} />}
    </div>
  );
}
