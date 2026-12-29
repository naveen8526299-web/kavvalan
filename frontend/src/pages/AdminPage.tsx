import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { ScamReport, User } from '../types';
import { RiskBadge } from '../components/RiskBadge';

export function AdminPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<ScamReport[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [a, u, r, l] = await Promise.all([api.adminAnalytics(), api.adminUsers(), api.listReports(), api.adminAuditLogs()]);
      setAnalytics(a);
      setUsers(u);
      setReports(r);
      setLogs(l);
    } catch (err: any) {
      setError(err?.message || 'Could not load admin dashboard.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user]);

  const handleVerify = async (reportId: number, decision: 'verified' | 'rejected') => {
    try {
      await api.verifyReport(reportId, { decision, review_note: `Reviewed by ${user?.full_name}`, anchor_on_blockchain: decision === 'verified' });
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Report review failed.');
    }
  };

  const handleToggleUser = async (target: User) => {
    try {
      await api.adminUpdateUser(target.id, { is_active: !target.is_active });
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Could not update user.');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="k-card p-8 text-center space-y-2">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#C94C50]" />
        <h1 className="text-xl font-bold text-[var(--k-text)]">Administrator Access Required</h1>
        <p className="text-sm text-[var(--k-text-muted)]">Sign in with an administrator account to access analytics, user management, and moderation.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">System Governance</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold text-[#101D35] dark:text-white">
          <ShieldCheck className="h-7 w-7 text-[#087E83]" /> Admin Dashboard
        </h1>
      </div>

      {error && <div className="rounded-xl border border-[#C94C50]/35 bg-[#C94C50]/10 p-3 text-xs text-[#9E2A2F] dark:text-red-200">{error}</div>}

      {analytics && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['Registered Users', analytics.total_registered_users],
            ['Total Stored Scans', analytics.total_scans],
            ['High/Critical Detections', analytics.high_risk_detections],
            ['Submitted Reports', analytics.submitted_reports],
          ].map(([label, val]) => (
            <div key={String(label)} className="k-card p-5">
              <p className="text-xs text-[var(--k-text-muted)]">{label}</p>
              <p className="mt-2 font-mono text-3xl font-bold text-[var(--k-text)]">{val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="k-card p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--k-text)]">Report Review Queue</h2>
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="k-card-muted flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <div className="max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--k-text)]">{r.title}</span>
                  <RiskBadge level={r.status} />
                  {r.is_demo && <span className="rounded-full bg-[#087E83]/12 px-2 py-0.5 text-[10px] font-semibold text-[#087E83]">DEMO</span>}
                </div>
                <p className="mt-1 font-mono text-[var(--k-text-muted)]">{r.indicator_preview_masked}</p>
              </div>
              {r.status === 'pending' && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => void handleVerify(r.id, 'verified')} className="k-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Hash
                  </button>
                  <button type="button" onClick={() => void handleVerify(r.id, 'rejected')} className="k-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#C94C50]">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="k-card p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--k-text)]">User Management ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--k-border)] text-[var(--k-text-muted)]">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--k-border)]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-medium text-[var(--k-text)]">{u.full_name}</td>
                  <td className="py-2.5 pr-3 font-mono text-[var(--k-text-muted)]">{u.email}</td>
                  <td className="py-2.5 pr-3 uppercase font-semibold text-[#087E83]">{u.role}</td>
                  <td className="py-2.5 pr-3"><RiskBadge level={u.is_active ? 'verified' : 'rejected'} label={u.is_active ? 'active' : 'disabled'} /></td>
                  <td className="py-2.5">
                    {u.id !== user.id && (
                      <button type="button" onClick={() => void handleToggleUser(u)} className="k-btn-secondary px-2.5 py-1 text-[11px]">
                        {u.is_active ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="k-card p-6 space-y-3">
        <h2 className="text-base font-bold text-[var(--k-text)]">Recent Security Audit Logs ({logs.length})</h2>
        <div className="max-h-60 space-y-1.5 overflow-y-auto font-mono text-[11px]">
          {logs.map((l) => (
            <div key={l.id} className="k-card-muted flex flex-wrap justify-between gap-2 px-3 py-2 text-[var(--k-text)]">
              <span><strong className="text-[#087E83]">{l.action}</strong> · {l.resource_type}#{l.resource_id}</span>
              <span className="text-[var(--k-text-muted)]">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
