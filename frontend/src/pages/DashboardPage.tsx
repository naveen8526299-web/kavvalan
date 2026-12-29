import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, SearchCheck, Shield, Users } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { DashboardOverview } from '../types';
import { RiskBadge } from '../components/RiskBadge';

const RISK_BAR_COLORS: Record<string, string> = {
  LOW: '#23845B',
  MEDIUM: '#D99A32',
  HIGH: '#C94C50',
  CRITICAL: '#9E2A2F',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);
    api
      .dashboardOverview()
      .then(setData)
      .catch((err) => setError(err?.message || 'Could not load dashboard.'))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087E83]">Security Overview</p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#101D35] dark:text-white">
            {user ? `Welcome back, ${user.full_name}` : 'KAAVAL Protection Workspace'}
          </h1>
          <p className="mt-1 text-sm text-[var(--k-text-muted)]">
            All numbers below come strictly from stored database records.
          </p>
        </div>

        <Link to="/check" className="k-btn-primary inline-flex items-center gap-2 px-5 text-sm">
          <SearchCheck className="h-4 w-4" /> Check a Payment
        </Link>
      </div>

      {!user ? (
        <div className="k-card p-8 text-center space-y-4">
          <Shield className="mx-auto h-10 w-10 text-[#087E83]" />
          <h2 className="text-xl font-bold text-[var(--k-text)]">Sign in to view your scan history &amp; stats</h2>
          <p className="mx-auto max-w-lg text-sm text-[var(--k-text-muted)]">
            You can check messages, URLs, UPI IDs, and QR codes right now — even offline. Sign in to save history and manage Family Guardians.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/auth" className="k-btn-primary inline-flex items-center px-6 text-sm">Sign In / Register</Link>
            <Link to="/check" className="k-btn-secondary inline-flex items-center px-6 text-sm">Open Check Payment</Link>
          </div>
        </div>
      ) : loading ? (
        <div className="k-card p-10 text-center text-sm text-[var(--k-text-muted)]">Loading your security overview...</div>
      ) : error ? (
        <div className="rounded-xl border border-[#C94C50]/35 bg-[#C94C50]/10 p-5 text-sm text-[#9E2A2F] dark:text-red-200">{error}</div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Items Analysed', value: data.total_scans, icon: Activity, color: 'text-[#087E83]' },
              { label: 'High & Critical Warnings', value: data.high_risk_warnings, icon: AlertTriangle, color: 'text-[#C94C50]' },
              { label: 'Active Family Guardians', value: data.active_guardians, icon: Users, color: 'text-[#23845B]' },
              { label: 'Demo Scans Included', value: data.demo_scans, icon: Shield, color: 'text-[#D99A32]' },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="k-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--k-text-muted)]">{kpi.label}</span>
                    <Icon className={`h-4 w-4 ${kpi.color}`} />
                  </div>
                  <p className="mt-2 font-mono text-3xl font-bold text-[var(--k-text)]">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="k-card p-6 lg:col-span-7">
              <h2 className="text-base font-bold text-[var(--k-text)]">Risk Distribution (Your Scans)</h2>
              <p className="mb-4 text-xs text-[var(--k-text-muted)]">Counts across LOW, MEDIUM, HIGH, and CRITICAL results.</p>
              <div className="h-56 w-full">
                {data.total_scans === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[var(--k-border)] text-xs text-[var(--k-text-muted)]">
                    No scans yet. Check your first message to populate this chart.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((k) => ({ level: k, count: data.risk_distribution[k] || 0 }))}>
                      <XAxis dataKey="level" stroke="#64748B" fontSize={12} />
                      <YAxis allowDecimals={false} stroke="#64748B" fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((k) => (
                          <Cell key={k} fill={RISK_BAR_COLORS[k]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="k-card flex flex-col justify-between p-6 lg:col-span-5">
              <div>
                <h2 className="text-base font-bold text-[var(--k-text)]">Scan Type Breakdown</h2>
                <div className="mt-4 space-y-2.5">
                  {[
                    { label: 'Messages', count: data.scan_type_breakdown.message, to: '/check' },
                    { label: 'URLs', count: data.scan_type_breakdown.url, to: '/scan/url' },
                    { label: 'QR / UPI', count: data.scan_type_breakdown.qr, to: '/scan/qr' },
                  ].map((row) => (
                    <Link key={row.label} to={row.to} className="k-card-muted flex items-center justify-between px-4 py-3 text-sm hover:border-[#087E83]">
                      <span className="font-medium text-[var(--k-text)]">{row.label}</span>
                      <span className="font-mono font-bold text-[#087E83]">{row.count}</span>
                    </Link>
                  ))}
                </div>
              </div>

              <Link to="/guardian" className="mt-5 flex items-center justify-between rounded-xl border border-[#23845B]/30 bg-[#23845B]/10 px-4 py-3 text-xs font-semibold text-[#1B6B49] dark:text-[#6EE0AE]">
                <span>Family Guardian: {data.active_guardians > 0 ? `${data.active_guardians} active` : 'Not configured yet'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="k-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--k-text)]">Recent Scans</h2>
              <Link to="/history" className="text-xs font-semibold text-[#087E83] hover:underline">View full history</Link>
            </div>
            {data.recent_scans.length === 0 ? (
              <p className="text-sm text-[var(--k-text-muted)]">No scans recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--k-border)] text-[var(--k-text-muted)]">
                    <tr>
                      <th className="py-2 pr-4">Type</th>
                      <th className="py-2 pr-4">Redacted Preview</th>
                      <th className="py-2 pr-4">Score</th>
                      <th className="py-2 pr-4">Risk</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--k-border)]">
                    {data.recent_scans.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4 font-mono font-semibold uppercase text-[#087E83]">{s.scan_type}</td>
                        <td className="max-w-[260px] truncate py-3 pr-4 text-[var(--k-text)]">
                          {s.sanitized_preview}
                          {s.is_demo && <span className="ml-2 rounded bg-[#D99A32]/15 px-1.5 py-0.5 text-[10px] text-[#8F600B] dark:text-[#F5C569]">Demo</span>}
                        </td>
                        <td className="py-3 pr-4 font-mono font-semibold text-[var(--k-text)]">{s.risk_score}</td>
                        <td className="py-3 pr-4"><RiskBadge level={s.risk_level} /></td>
                        <td className="whitespace-nowrap py-3 text-[var(--k-text-muted)]">{new Date(s.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
