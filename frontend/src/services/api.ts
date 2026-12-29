import {
  AnalysisResult,
  Campaign,
  DashboardOverview,
  GuardianStatus,
  ScanSummary,
  ScamReport,
  ThreatIntelligenceResponse,
  User,
} from '../types';

const TOKEN_KEY = 'kaaval_access_token';
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (typeof errData.detail === 'string') {
        detail = errData.detail;
      } else if (Array.isArray(errData.detail) && errData.detail[0]?.msg) {
        detail = errData.detail[0].msg;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; database: string; ai_explanation_mode: string; blockchain_mode: string }>('/api/health'),

  register: (payload: { full_name: string; email: string; password: string; language_preference: 'en' | 'ta' }) =>
    request<{ access_token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<User>('/api/auth/me'),

  updateProfile: (payload: { full_name?: string; language_preference?: 'en' | 'ta' }) =>
    request<User>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  analyzeMessage: (payload: { message: string; sender?: string; is_demo?: boolean; use_ai_explanation?: boolean }) =>
    request<AnalysisResult>('/api/analyze/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeUrl: (payload: { url: string; is_demo?: boolean; use_ai_explanation?: boolean }) =>
    request<AnalysisResult>('/api/analyze/url', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeQrPayload: (payload: { payload: string; is_demo?: boolean; use_ai_explanation?: boolean }) =>
    request<AnalysisResult>('/api/analyze/qr', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeVpa: (payload: { payload: string; is_demo?: boolean; use_ai_explanation?: boolean }) =>
    request<AnalysisResult>('/api/analyze/vpa', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeQrUpload: (file: File, isDemo = false) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('is_demo', String(isDemo));
    return request<AnalysisResult>('/api/analyze/qr/upload', {
      method: 'POST',
      body: fd,
    });
  },

  dashboardOverview: () => request<DashboardOverview>('/api/dashboard/overview'),

  scanHistory: (params?: { scan_type?: string; risk_level?: string; saved_only?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.scan_type) sp.set('scan_type', params.scan_type);
    if (params?.risk_level) sp.set('risk_level', params.risk_level);
    if (params?.saved_only) sp.set('saved_only', 'true');
    const q = sp.toString();
    return request<ScanSummary[]>(`/api/scans/history${q ? `?${q}` : ''}`);
  },

  scanDetail: (id: number) => request<any>(`/api/scans/${id}`),

  toggleSaveScan: (id: number) =>
    request<{ scan_id: number; is_saved: boolean }>(`/api/scans/${id}/save`, { method: 'POST' }),

  guardianStatus: () => request<GuardianStatus>('/api/guardian/status'),

  inviteGuardian: (payload: {
    guardian_email: string;
    guardian_name: string;
    relationship_label: string;
    notify_on_high: boolean;
    notify_on_critical: boolean;
    consent_share_preview: boolean;
  }) =>
    request<any>('/api/guardian/invite', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  respondInvitation: (id: number, action: 'accept' | 'decline') =>
    request<any>(`/api/guardian/invitations/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  updateGuardianPrefs: (id: number, prefs: { notify_on_high?: boolean; notify_on_critical?: boolean; consent_share_preview?: boolean }) =>
    request<any>(`/api/guardian/${id}/preferences`, {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    }),

  removeGuardian: (id: number) => request<any>(`/api/guardian/${id}`, { method: 'DELETE' }),

  triggerGuardianAlert: (scan_id: number, note = '') =>
    request<any>('/api/guardian/alerts', {
      method: 'POST',
      body: JSON.stringify({ scan_id, note }),
    }),

  recordGuardianDecision: (notification_id: number, decision: 'stop' | 'proceed' | 'reviewed', decision_note = '') =>
    request<any>(`/api/guardian/alerts/${notification_id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, decision_note }),
    }),

  submitReport: (payload: {
    category: string;
    title: string;
    description: string;
    indicator_type: 'message' | 'url' | 'vpa' | 'qr' | 'phone';
    indicator_value: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
  }) =>
    request<any>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listReports: (status?: string) =>
    request<ScamReport[]>(`/api/reports${status ? `?status=${status}` : ''}`),

  verifyReport: (id: number, payload: { decision: 'verified' | 'rejected'; review_note?: string; campaign_id?: number; anchor_on_blockchain?: boolean }) =>
    request<any>(`/api/reports/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  threats: () => request<ThreatIntelligenceResponse>('/api/threats'),

  campaigns: () => request<Campaign[]>('/api/campaigns'),

  createCampaign: (payload: {
    name: string;
    category: string;
    description_en: string;
    description_ta: string;
    pattern_keywords: string[];
    sample_text: string;
  }) =>
    request<any>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminAnalytics: () => request<any>('/api/admin/analytics'),
  adminUsers: () => request<User[]>('/api/admin/users'),
  adminUpdateUser: (id: number, payload: { is_active?: boolean; role?: 'user' | 'admin' }) =>
    request<any>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminAuditLogs: () => request<any[]>('/api/admin/audit-logs'),

  trustScanProviders: () => request<any>('/api/trust-scan/providers'),

  trustScanVerify: (payload: {
    payload: string;
    expected_merchant_name?: string;
    expected_amount?: number;
    user_lat?: number;
    user_lng?: number;
    gps_accuracy_meters?: number;
    merchant_lat?: number;
    merchant_lng?: number;
    merchant_address?: string;
    distance_threshold_meters?: number;
  }) =>
    request<any>('/api/trust-scan/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trustScanAppeal: (payload: { identifier: string; reason: string }) =>
    request<any>('/api/trust-scan/appeal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
