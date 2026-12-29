import React from 'react';
import { Lock, Server, ShieldCheck, WifiOff } from 'lucide-react';

export function PrivacyPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Data Handling &amp; Security</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <Lock className="h-7 w-7 text-[#087E83]" />
          Privacy &amp; Security
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--k-text-muted)]">
          You control whether a check stays 100% offline in your browser or uses your local KAAVAL backend.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="k-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#23845B]">
            <WifiOff className="h-5 w-5" />
            <h2 className="text-base font-bold text-[var(--k-text)]">What Runs Offline (Local Browser)</h2>
          </div>
          <ul className="space-y-1.5 text-sm text-[var(--k-text-muted)]">
            <li>• Offline Guardian message, URL, VPA, and UPI URI rules.</li>
            <li>• Exact suspicious phrase highlighting.</li>
            <li>• Local QR image decoding via <code className="font-mono text-xs">jsQR</code>.</li>
            <li>• Voice Guardian read-aloud via browser speech synthesis.</li>
            <li>• Theme, language, and accessibility preferences stored in <code className="font-mono text-xs">localStorage</code>.</li>
          </ul>
        </div>

        <div className="k-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#087E83]">
            <Server className="h-5 w-5" />
            <h2 className="text-base font-bold text-[var(--k-text)]">What Uses the Backend (Online Mode)</h2>
          </div>
          <ul className="space-y-1.5 text-sm text-[var(--k-text-muted)]">
            <li>• Saving personal scan history and bookmarks.</li>
            <li>• TF-IDF cosine similarity against stored scam campaigns.</li>
            <li>• OpenCV fallback QR image decoding.</li>
            <li>• Consent-based Family Guardian invitations and alert logs.</li>
            <li>• Optional Gemini phrasing (receives redacted indicator labels only, never PINs/OTPs).</li>
          </ul>
        </div>
      </div>

      <div className="k-card p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#087E83]">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-bold text-[var(--k-text)]">Security Controls Implemented</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs text-[var(--k-text-muted)]">
          {[
            ['Never Stored', 'UPI PINs, OTPs, CVVs, banking passwords, and card numbers are never stored and are auto-redacted from previews.'],
            ['SSRF Protection', 'URL Scanner parses strings statically and never fetches, visits, or probes user-provided links.'],
            ['Password Security', 'User passwords are hashed with bcrypt (salted, 12 rounds) and never logged.'],
            ['API Protection', 'Strict Pydantic input validation, request size caps, sliding-window rate limiting, and CORS restrictions.'],
            ['Database Safety', 'Parameterised SQLAlchemy ORM queries with foreign-key enforcement and role-based access checks.'],
            ['Consent First', 'Family Guardian alerts only include redacted previews when preview-sharing consent is enabled.'],
          ].map(([title, desc]) => (
            <div key={title} className="k-card-muted p-4 space-y-1">
              <p className="font-bold text-[var(--k-text)]">{title}</p>
              <p className="leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
