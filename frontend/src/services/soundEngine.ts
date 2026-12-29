/**
 * KAAVAL Optional Sound Identity (pure Web Audio API — zero audio assets).
 * - Disabled by default.
 * - Never autoplays.
 * - Gracefully no-ops if Web Audio is unavailable or blocked.
 */

export type SoundCue = 'click' | 'scan' | 'success' | 'warning' | 'error';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  offsetSec = 0,
  type: OscillatorType = 'sine',
  gainPeak = 0.045,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + offsetSec);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + offsetSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + offsetSec + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offsetSec + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + offsetSec);
  osc.stop(ctx.currentTime + offsetSec + durationSec + 0.02);
}

export function playKaavalSound(cue: SoundCue, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    switch (cue) {
      case 'click':
        playTone(ctx, 520, 0.06, 0, 'sine', 0.025);
        break;
      case 'scan':
        playTone(ctx, 440, 0.14, 0, 'sine', 0.035);
        playTone(ctx, 660, 0.18, 0.08, 'sine', 0.03);
        break;
      case 'success':
        playTone(ctx, 523.25, 0.16, 0, 'sine', 0.04);
        playTone(ctx, 659.25, 0.24, 0.11, 'sine', 0.04);
        break;
      case 'warning':
        playTone(ctx, 392, 0.16, 0, 'triangle', 0.04);
        playTone(ctx, 349.23, 0.22, 0.16, 'triangle', 0.04);
        break;
      case 'error':
        playTone(ctx, 220, 0.22, 0, 'triangle', 0.04);
        break;
    }
  } catch {
    // ignore browser audio restriction errors
  }
}
