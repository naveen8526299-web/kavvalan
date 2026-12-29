export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type RiskTier = 'LOW' | 'SUSPICIOUS' | 'HIGH';
export type ScanType = 'message' | 'url' | 'qr';
export type Language = 'en' | 'ta' | 'tanglish';
export type ThemeMode = 'light' | 'dark';
export type ProcessingPreference = 'auto' | 'offline' | 'online';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  language_preference: 'en' | 'ta';
  is_active: boolean;
  created_at: string;
}

export interface Indicator {
  code: string;
  label: string;
  category: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  weight: number;
  evidence_snippet: string;
  explanation_en: string;
  explanation_ta: string;
  explanation_tanglish?: string;
}

export interface CampaignMatch {
  campaign_id: number;
  name: string;
  category: string;
  similarity_score: number;
  matching_keywords: string[];
  report_count: number;
  is_demo: boolean;
  note: string;
}

export interface ActionDetection {
  action_code: string;
  action_label_en: string;
  action_label_ta: string;
  action_label_tanglish: string;
  claim_consistency: 'consistent' | 'mismatch' | 'unclear';
  consistency_en: string;
  consistency_ta: string;
  consistency_tanglish: string;
  detected_facts: string[];
  inferred_possibilities: string[];
  unknown_information: string[];
}

export interface MatchedPhrase {
  phrase: string;
  start: number;
  end: number;
  severity: string;
  label: string;
}

export interface AnalysisResult {
  scan_id: number;
  scan_type: ScanType;
  risk_score: number;
  risk_level: RiskLevel;
  risk_tier?: RiskTier;
  scoring_method: string;
  scoring_disclaimer: string;
  summary_en: string;
  summary_ta: string;
  summary_tanglish?: string;
  recommendation_en: string;
  recommendation_ta: string;
  recommendation_tanglish?: string;
  explanation_source: string;
  indicators: Indicator[];
  campaign_matches: CampaignMatch[];
  action_detection?: ActionDetection;
  matched_phrases?: MatchedPhrase[];
  processing_mode?: 'offline_local' | 'online_backend';
  raw_input_for_highlight?: string;
  metadata: Record<string, any>;
  guardian_alert_sent: boolean;
  guardian_alert_status: string;
  credential_warning: boolean;
  created_at: string;
}

export interface ScanSummary {
  id: number;
  scan_type: ScanType;
  sanitized_preview: string;
  risk_score: number;
  risk_level: RiskLevel;
  explanation_source: string;
  is_demo: boolean;
  is_saved: boolean;
  indicator_count: number;
  created_at: string;
}

export interface DashboardOverview {
  total_scans: number;
  high_risk_warnings: number;
  demo_scans: number;
  active_guardians: number;
  risk_distribution: Record<RiskLevel, number>;
  scan_type_breakdown: Record<ScanType, number>;
  recent_scans: Array<{
    id: number;
    scan_type: ScanType;
    sanitized_preview: string;
    risk_score: number;
    risk_level: RiskLevel;
    is_demo: boolean;
    created_at: string;
  }>;
}

export interface GuardianStatus {
  disclaimer: string;
  my_guardians: Array<{
    id: number;
    guardian_name: string;
    guardian_email: string;
    relationship_label: string;
    notify_on_high: boolean;
    notify_on_critical: boolean;
    consent_share_preview: boolean;
    created_at: string;
  }>;
  sent_invitations: Array<{
    id: number;
    guardian_name: string;
    guardian_email: string;
    relationship_label: string;
    status: string;
    expires_at: string;
    created_at: string;
  }>;
  received_invitations: Array<{
    id: number;
    owner_name: string;
    relationship_label: string;
    status: string;
    expires_at: string;
    created_at: string;
  }>;
  protecting: Array<{
    id: number;
    owner_name: string;
    relationship_label: string;
    notify_on_high: boolean;
    notify_on_critical: boolean;
  }>;
  alerts: Array<{
    id: number;
    direction: 'incoming' | 'outgoing';
    scan_id: number | null;
    recipient_email: string;
    channel: string;
    delivery_status: string;
    title: string;
    message: string;
    decision: string;
    decision_note: string;
    is_read: boolean;
    created_at: string;
  }>;
}

export interface ScamReport {
  id: number;
  category: string;
  title: string;
  description_sanitized: string;
  indicator_type: string;
  indicator_hash: string;
  indicator_preview_masked: string;
  severity: string;
  status: 'pending' | 'verified' | 'rejected';
  is_demo: boolean;
  campaign_id: number | null;
  review_note: string;
  blockchain_tx_hash: string;
  blockchain_mode: string;
  verified_at: string | null;
  created_at: string;
}

export interface Campaign {
  id: number;
  name: string;
  category: string;
  description_en: string;
  description_ta: string;
  pattern_keywords: string[];
  sample_text_sanitized: string;
  report_count: number;
  status: string;
  is_demo: boolean;
  created_at: string;
}

export interface ThreatIntelligenceResponse {
  summary: {
    total_reports: number;
    verified_real_reports: number;
    demo_reference_reports: number;
    pending_reports: number;
  };
  categories: Array<{ category: string; count: number }>;
  blockchain_registry: {
    mode: string;
    is_simulated: boolean;
    total_blocks: number;
    chain_intact: boolean;
    latest_block_hash?: string;
    note: string;
  };
  fingerprints: Array<{
    id: number;
    block_index: number;
    fingerprint_hash: string;
    category: string;
    indicator_type: string;
    payload_summary: string;
    chain_mode: string;
    tx_hash: string;
    previous_hash: string;
    is_verified: boolean;
    is_demo: boolean;
    created_at: string;
  }>;
}
