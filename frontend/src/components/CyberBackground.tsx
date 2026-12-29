import React, { useEffect, useRef } from 'react';
import { useTheme } from '../hooks/useTheme';

/**
 * Lightweight living cybersecurity background (pure CSS + SVG).
 * Light mode: Teal / Blue / Violet waves on warm white.
 * Dark mode: Royal Green / Lavender / Maroon waves on deep royal green.
 */
export function CyberBackground() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) return;
    const onMove = (e: MouseEvent) => {
      if (!glowRef.current) return;
      glowRef.current.style.transform = `translate3d(${e.clientX - 240}px, ${e.clientY - 240}px, 0)`;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="k-cyber-grid absolute inset-0 opacity-75 dark:opacity-70" />

      {/* Wave A: Teal (light) / Lavender (dark) */}
      <div
        className="k-wave-a absolute -top-40 -left-32 h-[480px] w-[480px] rounded-full blur-3xl opacity-[0.14] dark:opacity-[0.22]"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #C4A5F5 0%, transparent 70%)'
            : 'radial-gradient(circle, #087E83 0%, transparent 70%)',
        }}
      />
      {/* Wave B: Blue (light) / Maroon (dark) */}
      <div
        className="k-wave-b absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full blur-3xl opacity-[0.10] dark:opacity-[0.28]"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #7B1E3A 0%, transparent 70%)'
            : 'radial-gradient(circle, #2864D7 0%, transparent 70%)',
        }}
      />
      {/* Wave C: Violet (light) / Royal Emerald (dark) */}
      <div
        className="k-wave-a absolute -bottom-44 left-1/3 h-[440px] w-[440px] rounded-full blur-3xl opacity-[0.09] dark:opacity-[0.26]"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #247857 0%, transparent 70%)'
            : 'radial-gradient(circle, #8B63D9 0%, transparent 70%)',
        }}
      />

      <div
        ref={glowRef}
        className="hidden lg:block absolute top-0 left-0 h-[480px] w-[480px] rounded-full opacity-[0.06] dark:opacity-[0.14] transition-transform duration-300 ease-out"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #C4A5F5 0%, transparent 65%)'
            : 'radial-gradient(circle, #65D4C8 0%, transparent 65%)',
        }}
      />
    </div>
  );
}
