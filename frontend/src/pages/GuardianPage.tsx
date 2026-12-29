import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Info, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { GuardianStatus } from '../types';
import { RiskBadge } from '../components/RiskBadge';

export function GuardianPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<GuardianStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [guardianName, setGuardianName] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [relationship, setRelationship] = useState('Family Member');
  const [notifyHigh, setNotifyHigh] = useState(true);
  const [notifyCritical, setNotifyCritical] = useState(true);
  const [consentPreview, setConsentPreview] = useState(true);

  const loadStatus = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await api.guardianStatus();
      setStatus(data);
    } catch (err: any) {
      setError(err?.message || 'Could not load Family Guardian status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, [user]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await api.inviteGuardian({
        guardian_name: guardianName,
        guardian_email: guardianEmail,
        relationship_label: relationship,
        notify_on_high: notifyHigh,
        notify_on_critical: notifyCritical,
        consent_share_preview: consentPreview,
      });
      setFeedback(`Invitation sent to ${res.guardian_email} (simulated in-app delivery: ${res.notification_delivery}).`);
      setGuardianName('');
      setGuardianEmail('');
      await loadStatus();
    } catch (err: any) {
      setError(err?.message || 'Failed to invite guardian.');
    }
  };

  const handleRespond = async (id: number, action: 'accept' | 'decline') => {
    try {
      await api.respondInvitation(id, action);
      setFeedback(`Invitation ${action}ed.`);
      await loadStatus();
    } catch (err: any) {
      setError(err?.message || 'Could not respond to invitation.');
    }
  };

  const handleDecision = async (notifId: number, decision: 'stop' | 'proceed' | 'reviewed') => {
    try {
      await api.recordGuardianDecision(notifId, decision, `Guardian recommended: ${decision.toUpperCase()}`);
      setFeedback(`Recorded simulated recommendation: ${decision.toUpperCase()}.`);
      await loadStatus();
    } catch (err: any) {
      setError(err?.message || 'Could not record decision.');
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await api.removeGuardian(id);
      await loadStatus();
    } catch (err: any) {
      setError(err?.message || 'Could not remove guardian.');
    }
  };

  if (!user) {
    return (
      <div className="k-card p-8 text-center space-y-4">
        <Users className="mx-auto h-10 w-10 text-[#087E83]" />
        <h1 className="text-2xl font-extrabold text-[#101D35] dark:text-white">Family Guardian Mode</h1>
        <p className="mx-auto max-w-lg text-sm text-[var(--k-text-muted)]">
          Sign in to add trusted contacts, manage consent-based alert preferences, and test clearly labeled simulated STOP/VERIFY alerts.
        </p>
        <Link to="/auth" className="k-btn-primary inline-flex items-center px-6 text-sm">
          Sign In / Register
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Trusted Contact Protection</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <Users className="h-7 w-7 text-[#087E83]" />
          Family Guardian Mode
        </h1>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-[#D99A32]/35 bg-[#D99A32]/10 px-4 py-3 text-xs text-[#8F600B] dark:text-[#F5C569]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Prototype Simulation:</strong> Alerts use in-app notification fallback unless SMTP email is configured. Family members cannot remotely block real UPI transactions inside Google Pay, PhonePe, or Paytm. No message preview is shared without explicit consent.
        </span>
      </div>

      {error && <div className="rounded-xl border border-[#C94C50]/35 bg-[#C94C50]/10 p-3 text-xs text-[#9E2A2F] dark:text-red-200">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#23845B]/35 bg-[#23845B]/10 p-3 text-xs text-[#1B6B49] dark:text-[#6EE0AE]">{feedback}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleInvite} className="k-card p-6 space-y-4 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
            <UserPlus className="h-4 w-4 text-[#087E83]" /> Add a Trusted Contact
          </h2>
          <div>
            <label htmlFor="g-name" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Guardian Name</label>
            <input id="g-name" type="text" required value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="e.g., Karthik" className="k-input w-full px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label htmlFor="g-email" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Guardian Email</label>
            <input id="g-email" type="email" required value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} placeholder="family@example.com" className="k-input w-full px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label htmlFor="g-rel" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Relationship</label>
            <select id="g-rel" value={relationship} onChange={(e) => setRelationship(e.target.value)} className="k-input w-full px-3 py-2.5 text-sm">
              <option>Son / Daughter</option>
              <option>Parent</option>
              <option>Spouse</option>
              <option>Sibling</option>
              <option>Family Member</option>
              <option>Trusted Friend</option>
            </select>
          </div>
          <div className="space-y-2 text-xs text-[var(--k-text)]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={notifyHigh} onChange={(e) => setNotifyHigh(e.target.checked)} className="accent-[#087E83]" />
              Alert on HIGH risk warnings
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={notifyCritical} onChange={(e) => setNotifyCritical(e.target.checked)} className="accent-[#087E83]" />
              Alert on CRITICAL risk warnings
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={consentPreview} onChange={(e) => setConsentPreview(e.target.checked)} className="accent-[#087E83]" />
              Explicit consent to share redacted preview
            </label>
          </div>
          <button type="submit" className="k-btn-primary w-full text-sm">Send Guardian Invitation</button>
        </form>

        <div className="space-y-5 lg:col-span-7">
          {loading ? (
            <div className="k-card p-6 text-sm text-[var(--k-text-muted)]">Loading guardian status...</div>
          ) : (
            <>
              {status && status.received_invitations.length > 0 && (
                <div className="k-card border-[#087E83]/40 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#087E83]">Pending Invitations For You</h3>
                  {status.received_invitations.map((inv) => (
                    <div key={inv.id} className="k-card-muted flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--k-text)]">{inv.owner_name}</p>
                        <p className="text-[var(--k-text-muted)]">Relationship: {inv.relationship_label}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void handleRespond(inv.id, 'accept')} className="k-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs">
                          <Check className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button type="button" onClick={() => void handleRespond(inv.id, 'decline')} className="k-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs">
                          <X className="h-3.5 w-3.5" /> Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="k-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-[var(--k-text)]">My Active Guardians ({status?.my_guardians.length ?? 0})</h3>
                {!status?.my_guardians.length ? (
                  <p className="text-xs text-[var(--k-text-muted)]">No active guardians yet. Invite someone you trust.</p>
                ) : (
                  status.my_guardians.map((g) => (
                    <div key={g.id} className="k-card-muted flex flex-wrap items-center justify-between gap-2 p-3.5 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--k-text)]">
                          {g.guardian_name} <span className="font-normal text-[var(--k-text-muted)]">({g.relationship_label})</span>
                        </p>
                        <p className="text-[var(--k-text-muted)]">{g.guardian_email}</p>
                      </div>
                      <button type="button" onClick={() => void handleRemove(g.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#C94C50]/35 px-2.5 py-1.5 text-[#C94C50] hover:bg-[#C94C50]/10">
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  ))
                )}

                {status && status.sent_invitations.filter((i) => i.status === 'pending').length > 0 && (
                  <div className="border-t border-[var(--k-border)] pt-3">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--k-text-muted)]">Sent Pending Invitations</p>
                    {status.sent_invitations.filter((i) => i.status === 'pending').map((i) => (
                      <div key={i.id} className="k-card-muted mb-1.5 flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-[var(--k-text)]">{i.guardian_name} ({i.guardian_email})</span>
                        <RiskBadge level="pending" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="k-card p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--k-text)]">
          <Bell className="h-4 w-4 text-[#D99A32]" /> Simulated Alert History ({status?.alerts.length ?? 0})
        </h2>
        {!status?.alerts.length ? (
          <p className="text-xs text-[var(--k-text-muted)]">No alerts yet. High-risk scans triggered while signed in appear here.</p>
        ) : (
          <div className="space-y-3">
            {status.alerts.map((a) => (
              <div key={a.id} className="k-card-muted p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RiskBadge level={a.direction === 'incoming' ? 'high' : 'info'} label={a.direction} />
                    <span className="font-semibold text-[var(--k-text)]">{a.title}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--k-text-muted)]">
                    {a.delivery_status} · <strong className="uppercase text-[#087E83]">{a.decision}</strong>
                  </span>
                </div>
                <p className="whitespace-pre-line text-[var(--k-text)]">{a.message}</p>
                {a.direction === 'incoming' && a.scan_id && a.decision === 'pending' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button type="button" onClick={() => void handleDecision(a.id, 'stop')} className="rounded-lg border border-[#C94C50]/40 bg-[#C94C50]/12 px-3 py-1.5 font-semibold text-[#9E2A2F] dark:text-red-200">
                      Recommend STOP
                    </button>
                    <button type="button" onClick={() => void handleDecision(a.id, 'proceed')} className="rounded-lg border border-[#23845B]/40 bg-[#23845B]/12 px-3 py-1.5 font-semibold text-[#1B6B49] dark:text-[#6EE0AE]">
                      Recommend VERIFY &amp; PROCEED
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
