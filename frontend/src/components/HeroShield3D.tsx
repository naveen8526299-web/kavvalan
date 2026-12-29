import React from 'react';
import { useTheme } from '../hooks/useTheme';

/**
 * Futuristic 3D-feel layered security shield.
 * Adapts cleanly to Light Mode (Navy/Teal/Mint) and Dark Mode (Royal Green/Lavender/Maroon).
 */
export function HeroShield3D() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const faceTop = isDark ? '#1B4435' : '#182F4F';
  const faceMid = isDark ? '#0F2C22' : '#10233F';
  const faceBot = isDark ? '#7B1E3A' : '#087E83';
  const rimA = isDark ? '#C4A5F5' : '#65D4C8';
  const rimB = isDark ? '#A63356' : '#2864D7';
  const rimC = isDark ? '#2E8B63' : '#8B63D9';
  const accent = isDark ? '#C4A5F5' : '#65D4C8';
  const chipBg = isDark ? 'bg-[#0F2C22]/92 border-[#C4A5F5]/40 text-[#E2D4FB]' : 'bg-[#10233F]/92 border-[#65D4C8]/35 text-[#65D4C8]';
  const chipBg2 = isDark ? 'bg-[#7B1E3A]/92 border-[#C4A5F5]/40 text-[#F5F2FB]' : 'bg-[#10233F]/92 border-[#2864D7]/40 text-blue-200';

  return (
    <div className="relative mx-auto flex h-[340px] w-[340px] items-center justify-center sm:h-[400px] sm:w-[400px]" aria-hidden="true">
      <div
        className="k-pulse-soft absolute inset-8 rounded-full blur-2xl opacity-40"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(196,165,245,0.42) 0%, rgba(123,30,58,0.32) 55%, transparent 75%)'
            : 'radial-gradient(circle, rgba(101,212,200,0.45) 0%, rgba(40,100,215,0.18) 55%, transparent 75%)',
        }}
      />

      <svg viewBox="0 0 360 360" className="relative h-full w-full drop-shadow-[0_24px_50px_rgba(6,22,16,0.45)]">
        <defs>
          <linearGradient id="kaavalShieldFace" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={faceTop} />
            <stop offset="55%" stopColor={faceMid} />
            <stop offset="100%" stopColor={faceBot} />
          </linearGradient>
          <linearGradient id="kaavalRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={rimA} />
            <stop offset="55%" stopColor={rimB} />
            <stop offset="100%" stopColor={rimC} />
          </linearGradient>
          <linearGradient id="kaavalBeam" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accent} stopOpacity="0" />
            <stop offset="50%" stopColor={accent} stopOpacity="0.95" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
          <clipPath id="shieldClip">
            <path d="M180 68 L266 104 V180 C266 238 228 278 180 296 C132 278 94 238 94 180 V104 Z" />
          </clipPath>
        </defs>

        <g className="k-spin-slow">
          <circle cx="180" cy="180" r="158" fill="none" stroke="url(#kaavalRim)" strokeOpacity="0.45" strokeWidth="1.6" strokeDasharray="8 10" />
          <circle cx="180" cy="22" r="4" fill={rimA} />
          <circle cx="338" cy="180" r="3.5" fill={rimB} />
          <circle cx="180" cy="338" r="3.5" fill={rimC} />
        </g>

        <g className="k-spin-reverse">
          <circle cx="180" cy="180" r="134" fill="none" stroke={accent} strokeOpacity="0.32" strokeWidth="1.2" strokeDasharray="44 18 12 18" />
          <circle cx="84" cy="86" r="3" fill={accent} />
          <circle cx="274" cy="276" r="3" fill={rimB} />
        </g>

        <path
          d="M180 74 L270 112 V184 C270 244 230 284 180 302 C130 284 90 244 90 184 V112 Z"
          fill="#061610"
          fillOpacity="0.58"
        />

        <path
          d="M180 68 L266 104 V180 C266 238 228 278 180 296 C132 278 94 238 94 180 V104 Z"
          fill="url(#kaavalShieldFace)"
          stroke="url(#kaavalRim)"
          strokeWidth="3"
        />

        <path
          d="M180 82 L252 112 V178 C252 227 220 262 180 278 C140 262 108 227 108 178 V112 Z"
          fill="none"
          stroke={accent}
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />

        <g stroke={accent} strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.9">
          <path d="M138 144 V130 H152" />
          <path d="M222 144 V130 H208" />
          <path d="M138 206 V220 H152" />
          <path d="M222 206 V220 H208" />
        </g>

        <g fill={accent} opacity="0.24">
          <rect x="148" y="142" width="16" height="16" rx="3" />
          <rect x="196" y="142" width="16" height="16" rx="3" />
          <rect x="148" y="190" width="16" height="16" rx="3" />
          <rect x="172" y="166" width="16" height="16" rx="3" />
          <rect x="198" y="192" width="12" height="12" rx="2" />
        </g>

        <g clipPath="url(#shieldClip)">
          <rect x="94" y="102" width="172" height="3" fill="url(#kaavalBeam)" className="k-scan-line" />
        </g>

        <path
          d="M156 177 L173 194 L206 158"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className={`absolute -left-2 top-16 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-lg ${chipBg}`}>
        QR Integrity
      </div>
      <div className={`absolute -right-2 bottom-20 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-lg ${chipBg2}`}>
        EN · தமிழ் · Tng
      </div>
    </div>
  );
}
