import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  GitCompareArrows,
  HelpCircle,
  Info,
  Languages,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AnalysisResult } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useTheme } from '../hooks/useTheme';
import { api } from '../services/api';
import { isSpeechSupported, speakExplanation, stopVoice } from '../services/voiceGuardian';
import { RiskGauge } from './RiskGauge';
import { RiskBadge } from './RiskBadge';
import { PhraseHighlighter } from './PhraseHighlighter';

export function AnalysisResultPanel({
  result,
  onScanAnother,
}: {
  result: AnalysisResult;
  onScanAnother?: () => void;
}) {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const { voiceAutoRead } = useTheme();

  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [alertSending, setAlertSending] = useState(false);
  const [alertMsg, setAlertMsg] = useState<string | null>(
    result.guardian_alert_sent
      ? `Alert sent to active Family Guardian(s) (${result.guardian_alert_status}).`
      : null,
  );
  const [saved, setSaved] = useState(false);
  const [showFalsePos, setShowFalsePos] = useState(false);
  const [fpNote, setFpNote] = useState('');
  const [fpStatus, setFpStatus] = useState<string | null>(null);

  const isOffline = result.processing_mode === 'offline_local';
  const action = result.action_detection;
  const activeTier = result.risk_tier || (result.risk_score >= 50 ? 'HIGH' : result.risk_score >= 25 ? 'SUSPICIOUS' : 'LOW');

  const spokenSummary =
    lang === 'ta'
      ? `${result.summary_ta} ${result.recommendation_ta}`
      : lang === 'tanglish'
        ? `${result.summary_tanglish || result.summary_en} ${result.recommendation_tanglish || result.recommendation_en}`
        : `${result.summary_en} ${result.recommendation_en}`;

  useEffect(() => {
    stopVoice();
    setSpeaking(false);
    if (voiceAutoRead && isSpeechSupported()) {
      const ok = speakExplanation(spokenSummary, lang, () => setSpeaking(false));
      if (ok) setSpeaking(true);
    }
    return () => stopVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.scan_id, result.created_at]);

  const handleVoiceToggle = () => {
    if (speaking) {
      stopVoice();
      setSpeaking(false);
      return;
    }
    const ok = speakExplanation(spokenSummary, lang, () => setSpeaking(false));
    if (ok) setSpeaking(true);
  };

  const buildShareText = () =>
    [
      `KAAVAL (காவல்) Payment Safety Check`,
      `Risk: ${activeTier} (${result.risk_score}/100 — illustrative heuristic score)`,
      action ? `Detected Action: ${action.action_label_en}` : '',
      action ? `Claim Consistency: ${action.claim_consistency.toUpperCase()}` : '',
      `English: ${result.summary_en}`,
      `தமிழ்: ${result.summary_ta}`,
      `Next step: ${result.recommendation_en}`,
      `Note: KAAVAL cannot verify live bank transactions or block UPI apps.`,
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareMsg('Copy was blocked by the browser.');
    }
  };

  const handleShare = async () => {
    const text = buildShareText();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'KAAVAL Safety Result', text });
        return;
      } catch {
        // user cancelled or unavailable
      }
    }
    await handleCopy();
    setShareMsg('Summary copied — paste it into WhatsApp or SMS to warn family.');
    setTimeout(() => setShareMsg(null), 3000);
  };

  const handleTriggerAlert = async () => {
    if (!result.scan_id) {
      setAlertMsg('Switch to Online analysis while signed in to dispatch Family Guardian alerts.');
      return;
    }
    setAlertSending(true);
    setAlertMsg(null);
    try {
      const res = await api.triggerGuardianAlert(result.scan_id, 'Manual alert requested from Check Payment.');
      setAlertMsg(`Simulated/sent ${res.alerts_sent} alert(s) via ${res.delivery_status}.`);
    } catch (err: any) {
      setAlertMsg(err?.message || 'Could not trigger guardian alert.');
    } finally {
      setAlertSending(false);
    }
  };

  const handleSave = async () => {
    if (!result.scan_id) return;
    try {
      const res = await api.toggleSaveScan(result.scan_id);
      setSaved(res.is_saved);
    } catch {
      // ignore
    }
  };

  const handleFalsePositiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFpStatus('Please sign in to submit classification feedback for administrator review.');
      return;
    }
    try {
      await api.submitReport({
        category: 'false_positive_feedback',
        title: `Classification feedback (${activeTier}, ${result.risk_score}/100)`,
        description: fpNote.trim() || 'User reported a potentially incorrect classification.',
        indicator_type: result.scan_type === 'url' ? 'url' : result.scan_type === 'qr' ? 'qr' : 'message',
        indicator_value: `scan-${result.scan_id || 'offline'}-feedback`,
        severity: 'low',
      });
      setFpStatus('Thank you! Feedback submitted for review. No sensitive credentials were stored.');
      setFpNote('');
      setShowFalsePos(false);
    } catch (err: any) {
      setFpStatus(err?.message || 'Could not submit feedback.');
    }
  };

  return (
    <div className="space-y-5" aria-live="polite">
      {/* Privacy Processing Indicator */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
          isOffline
            ? 'border-[#23845B]/30 bg-[#23845B]/8 text-[#1B6B49] dark:text-[#6EE0AE]'
            : 'border-[#087E83]/30 bg-[#087E83]/8 text-[#066266] dark:text-[#62D4C8]'
        }`}
      >
        <span className="inline-flex items-center gap-2 font-medium">
          {isOffline ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
          {isOffline
            ? 'Processed Locally (Offline Guardian) — Your text never left this browser.'
            : 'Analysed Online via Local Backend — Redacted preview stored; PINs/OTPs never forwarded to AI.'}
        </span>
        <span className="font-mono text-[11px] opacity-80">{result.explanation_source}</span>
      </div>

      {result.credential_warning && (
        <div className="flex items-start gap-3 rounded-xl border border-[#C94C50]/40 bg-[#C94C50]/10 p-4 text-sm text-[#9E2A2F] dark:text-red-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Sensitive credential detected &amp; redacted</p>
            <p className="mt-0.5 text-xs">
              Never enter your real UPI PIN, OTP, CVV, or bank password here or in any message.
            </p>
          </div>
        </div>
      )}

      {/* Main Verdict Card */}
      <div className="k-card p-6 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col items-center justify-center lg:col-span-4 lg:border-r lg:border-[var(--k-border)] lg:pr-6">
            <RiskGauge score={result.risk_score} level={result.risk_level} tier={activeTier} />

            {/* Voice Guardian */}
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={handleVoiceToggle}
                className="k-btn-secondary mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs"
              >
                {speaking ? (
                  <>
                    <VolumeX className="h-4 w-4 text-[#C94C50]" />
                    Stop Voice Explanation
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-[#087E83]" />
                    Listen ({lang === 'ta' ? 'தமிழ்' : lang === 'tanglish' ? 'Tanglish' : 'English'})
                  </>
                )}
              </button>
            )}
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeTier === 'HIGH' ? (
                  <AlertTriangle className="h-5 w-5 text-[#C94C50]" />
                ) : activeTier === 'SUSPICIOUS' ? (
                  <AlertTriangle className="h-5 w-5 text-[#D99A32]" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-[#23845B]" />
                )}
                <h3 className="text-xl font-bold text-[var(--k-text)]">Analysis Result</h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleCopy} className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                  {copied ? <Check className="h-3.5 w-3.5 text-[#23845B]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={handleShare} className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
                {user && result.scan_id > 0 && (
                  <>
                    <button type="button" onClick={handleSave} className="k-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                      <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-[#087E83] text-[#087E83]' : ''}`} />
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      disabled={alertSending}
                      onClick={handleTriggerAlert}
                      className="k-btn-secondary inline-flex items-center gap-1.5 border-[#D99A32]/50 px-3 py-1.5 text-xs text-[#8F600B] dark:text-[#F5C569]"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      {alertSending ? 'Sending...' : 'Notify Guardian'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {shareMsg && <p className="text-xs text-[#087E83] font-medium">{shareMsg}</p>}
            {alertMsg && (
              <div className="rounded-xl border border-[#087E83]/30 bg-[#087E83]/8 px-3 py-2 text-xs text-[#066266] dark:text-[#62D4C8]">
                {alertMsg}
              </div>
            )}

            {/* Engine 1 & Engine 2 Cards */}
            {action && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="k-card-muted p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
                    Action Detected (Engine 1)
                  </p>
                  <p className="text-sm font-bold text-[var(--k-text)]">
                    {lang === 'ta'
                      ? action.action_label_ta
                      : lang === 'tanglish'
                        ? action.action_label_tanglish
                        : action.action_label_en}
                  </p>
                </div>

                <div className="k-card-muted p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
                      Claim Consistency (Engine 2)
                    </p>
                    <RiskBadge level={action.claim_consistency} />
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--k-text)]">
                    {lang === 'ta'
                      ? action.consistency_ta
                      : lang === 'tanglish'
                        ? action.consistency_tanglish
                        : action.consistency_en}
                  </p>
                </div>
              </div>
            )}

            {/* Tri-lingual Explanations */}
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--k-border)] bg-[var(--k-surface-muted)]/60 p-4">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#087E83]">
                  <Languages className="h-3.5 w-3.5" />
                  English Explanation
                </div>
                <p className="text-sm leading-relaxed text-[var(--k-text)]">{result.summary_en}</p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--k-text-muted)]">
                  <span className="font-semibold text-[#23845B] dark:text-[#6EE0AE]">Recommended next action: </span>
                  {result.recommendation_en}
                </p>
              </div>

              <div className="lang-tamil rounded-xl border border-[#087E83]/25 bg-[#087E83]/6 p-4">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#087E83] dark:text-[#62D4C8]">
                  <Languages className="h-3.5 w-3.5" />
                  தமிழ் விளக்கம் (Tamil)
                </div>
                <p className="text-sm leading-relaxed text-[var(--k-text)]">{result.summary_ta}</p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--k-text-muted)]">
                  <span className="font-semibold text-[#23845B] dark:text-[#6EE0AE]">பாதுகாப்பு நடவடிக்கை: </span>
                  {result.recommendation_ta}
                </p>
              </div>

              {result.summary_tanglish && (
                <div className="rounded-xl border border-[var(--k-border)] bg-[var(--k-surface)] p-3.5">
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">
                    Tanglish Summary
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--k-text)]">{result.summary_tanglish}</p>
                  {result.recommendation_tanglish && (
                    <p className="mt-1 text-xs text-[var(--k-text-muted)]">{result.recommendation_tanglish}</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--k-border)] pt-3 text-[11px] text-[var(--k-text-muted)]">
              <span className="inline-flex items-start gap-1.5 max-w-xl">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {result.scoring_disclaimer}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFalsePos((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--k-text-muted)] underline hover:text-[#087E83]"
                >
                  <Flag className="h-3 w-3" /> Report incorrect result
                </button>
                {onScanAnother && (
                  <button
                    type="button"
                    onClick={onScanAnother}
                    className="font-semibold text-[#087E83] hover:underline"
                  >
                    Scan another
                  </button>
                )}
              </div>
            </div>

            {fpStatus && (
              <p className="rounded-lg bg-[#087E83]/10 px-3 py-2 text-xs text-[#087E83] dark:text-[#62D4C8]">
                {fpStatus}
              </p>
            )}
            {showFalsePos && (
              <form onSubmit={handleFalsePositiveSubmit} className="k-card-muted p-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--k-text)]">Report incorrect classification / false positive</p>
                <input
                  type="text"
                  value={fpNote}
                  onChange={(e) => setFpNote(e.target.value)}
                  placeholder="Briefly explain why this result looks wrong (no PIN/OTP)"
                  className="k-input w-full px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button type="submit" className="k-btn-primary px-4 py-1.5 text-xs">Submit Feedback</button>
                  <button type="button" onClick={() => setShowFalsePos(false)} className="k-btn-secondary px-3 py-1.5 text-xs">Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Inline Phrase Highlighter */}
        {result.raw_input_for_highlight && result.matched_phrases && result.matched_phrases.length > 0 && (
          <PhraseHighlighter text={result.raw_input_for_highlight} phrases={result.matched_phrases} />
        )}
      </div>

      {/* Facts vs Inferred vs Unknown Transparency */}
      {action && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="k-card p-5 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#087E83]">
              <CheckCircle2 className="h-4 w-4" /> Detected Facts
            </p>
            <ul className="space-y-1.5 text-xs text-[var(--k-text)]">
              {action.detected_facts.map((f, i) => (
                <li key={i} className="leading-relaxed">• {f}</li>
              ))}
            </ul>
          </div>
          <div className="k-card p-5 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B57B14] dark:text-[#F0B85A]">
              <AlertTriangle className="h-4 w-4" /> Inferred Possibilities
            </p>
            <ul className="space-y-1.5 text-xs text-[var(--k-text)]">
              {action.inferred_possibilities.map((f, i) => (
                <li key={i} className="leading-relaxed">• {f}</li>
              ))}
            </ul>
          </div>
          <div className="k-card p-5 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--k-text-muted)]">
              <HelpCircle className="h-4 w-4" /> Unknown Information
            </p>
            <ul className="space-y-1.5 text-xs text-[var(--k-text-muted)]">
              {action.unknown_information.map((f, i) => (
                <li key={i} className="leading-relaxed">• {f}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Detailed Indicator Evidence */}
      <div className="k-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-base font-bold text-[var(--k-text)]">
            Security Evidence ({result.indicators.length})
          </h4>
          <span className="text-xs text-[var(--k-text-muted)]">Reasons behind the score</span>
        </div>

        {result.indicators.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-[#23845B]/25 bg-[#23845B]/8 p-4 text-sm text-[#1B6B49] dark:text-[#6EE0AE]">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              No built-in scam indicator matched. Remember: this does not guarantee safety — always verify the payee name and amount inside your UPI app.
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {result.indicators.map((ind, idx) => (
              <div key={`${ind.code}-${idx}`} className="k-card-muted p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={ind.severity} />
                    <span className="text-sm font-semibold text-[var(--k-text)]">{ind.label}</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#087E83]">+{ind.weight} pts</span>
                </div>
                {ind.weight > 0 && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (ind.weight / 45) * 100)}%`,
                        backgroundColor: ind.severity === 'critical' || ind.severity === 'high' ? '#C94C50' : '#D99A32',
                      }}
                    />
                  </div>
                )}
                {ind.evidence_snippet && (
                  <p className="mt-2 font-mono text-xs text-[var(--k-text-muted)]">
                    Evidence: <span className="text-[var(--k-text)]">{ind.evidence_snippet}</span>
                  </p>
                )}
                <p className="mt-2 text-xs text-[var(--k-text)]">{ind.explanation_en}</p>
                <p className="lang-tamil mt-1 text-xs text-[var(--k-text-muted)]">{ind.explanation_ta}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Campaign Similarity Matches */}
      {result.campaign_matches && result.campaign_matches.length > 0 && (
        <div className="k-card p-6">
          <div className="mb-2 flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-[#087E83]" />
            <h4 className="text-base font-bold text-[var(--k-text)]">Similar Reference Patterns (TF-IDF)</h4>
          </div>
          <p className="mb-4 text-xs text-[var(--k-text-muted)]">
            Text similarity alone does not confirm fraud. Matches show phrasing overlap with stored reference campaigns.
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {result.campaign_matches.map((m) => (
              <div key={m.campaign_id} className="k-card-muted p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--k-text)]">{m.name}</p>
                    <p className="text-[11px] uppercase tracking-wide text-[var(--k-text-muted)]">
                      {m.category.replace('_', ' ')} {m.is_demo ? '· Demo Pattern' : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#087E83]/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#087E83]">
                    {Math.round(m.similarity_score * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
