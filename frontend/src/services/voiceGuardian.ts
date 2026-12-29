import { Language } from '../types';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopVoice(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakExplanation(
  text: string,
  lang: Language,
  onEnd?: () => void,
): boolean {
  if (!isSpeechSupported() || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = lang === 'ta' ? 0.92 : 0.96;
  utterance.pitch = 1.0;

  const targetLang = lang === 'ta' ? 'ta-IN' : 'en-IN';
  utterance.lang = targetLang;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((v) => v.lang.toLowerCase().startsWith(lang === 'ta' ? 'ta' : 'en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (match) utterance.voice = match;

  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}
