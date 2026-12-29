/**
 * Local Known Scam Fingerprint Cache (with safe expiry).
 * - Stores ONLY SHA-256 hashes & categories (never raw personal data or messages).
 * - Expires automatically after 24 hours.
 * - Absence from this cache NEVER means a message, URL, or UPI ID is safe.
 */

import { api } from './api';

const CACHE_KEY = 'kaaval_fingerprint_cache_v1';
const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface CachedFingerprintEntry {
  hash: string;
  category: string;
  indicator_type: string;
  is_demo: boolean;
}

export interface FingerprintCacheState {
  updated_at: number;
  expires_at: number;
  entries: CachedFingerprintEntry[];
}

export function readFingerprintCache(): FingerprintCacheState | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FingerprintCacheState;
    if (!parsed || typeof parsed.expires_at !== 'number' || Date.now() > parsed.expires_at) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearFingerprintCache(): void {
  localStorage.removeItem(CACHE_KEY);
}

export async function refreshFingerprintCache(): Promise<FingerprintCacheState> {
  const intel = await api.threats();
  const now = Date.now();
  const state: FingerprintCacheState = {
    updated_at: now,
    expires_at: now + TTL_MS,
    entries: intel.fingerprints.map((fp) => ({
      hash: fp.fingerprint_hash,
      category: fp.category,
      indicator_type: fp.indicator_type,
      is_demo: fp.is_demo,
    })),
  };
  localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  return state;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function checkLocalFingerprintCache(
  indicatorType: 'message' | 'url' | 'qr' | 'vpa',
  rawValue: string,
): Promise<CachedFingerprintEntry | null> {
  const cache = readFingerprintCache();
  if (!cache || !cache.entries.length || typeof crypto === 'undefined' || !crypto.subtle) {
    return null;
  }
  const normalized = `${indicatorType}:${rawValue.trim().toLowerCase()}`;
  const digest = await sha256Hex(normalized);
  return cache.entries.find((e) => e.hash === digest) || null;
}
