# KAAVAL REST API Reference

Interactive OpenAPI / Swagger UI is served automatically at `/docs` (ReDoc at `/redoc`).

Base URL (local): `http://127.0.0.1:8000`

Authentication: Bearer JWT returned by `/api/auth/login` or `/api/auth/register`.

## Health
- `GET /api/health` — Service status, database connectivity, AI explanation mode, and blockchain registry mode.

## Authentication & Profile
- `POST /api/auth/register` — Register a new user (`full_name`, `email`, `password` min 8 chars, `language_preference`: `"en" | "ta"`).
- `POST /api/auth/login` — Authenticate and receive JWT `access_token` + user profile.
- `GET /api/auth/me` *(Auth)* — Retrieve current user profile.
- `PATCH /api/auth/me` *(Auth)* — Update `full_name` and/or `language_preference`.

## Analysis Engine
- `POST /api/analyze/message` *(Optional Auth)* — Analyze SMS/WhatsApp/payment text. Returns 0–100 heuristic risk score, level (`LOW | MEDIUM | HIGH | CRITICAL`), weighted indicators, EN/TA explanations, TF-IDF campaign matches, and credential redaction notice.
- `POST /api/analyze/url` *(Optional Auth)* — SSRF-safe static URL analysis. Never fetches the URL.
- `POST /api/analyze/qr` *(Optional Auth)* — Parse and inspect a decoded QR payload / UPI URI (`pa`, `pn`, `am`, `cu`, `tn`, etc.).
- `POST /api/analyze/qr/upload` *(Optional Auth)* — Upload a QR image (`PNG`, `JPG`, `WEBP`, max 5 MB), decode in memory with OpenCV, and inspect payload.

## Scans & Dashboard
- `GET /api/dashboard/overview` *(Auth)* — Real stored scan totals, high-risk count, active guardians, risk distribution, scan type breakdown, and recent scans.
- `GET /api/scans/history` *(Auth)* — Filterable scan history (`scan_type`, `risk_level`, `saved_only`, `limit`).
- `GET /api/scans/{scan_id}` *(Auth / Owner or Admin)* — Full redacted scan record with indicators.
- `POST /api/scans/{scan_id}/save` *(Auth)* — Toggle saved/bookmarked status on a scan.

## Family Guardian Mode
- `POST /api/guardian/invite` *(Auth)* — Invite a trusted family contact by email with threshold & consent settings.
- `GET /api/guardian/status` *(Auth)* — Active guardians, sent/received invitations, protected users, and incoming/outgoing alert feed.
- `POST /api/guardian/invitations/{invitation_id}/respond` *(Auth)* — Accept or decline a received invitation.
- `PATCH /api/guardian/{guardian_id}/preferences` *(Auth)* — Update notification thresholds or preview-sharing consent.
- `DELETE /api/guardian/{guardian_id}` *(Auth)* — Deactivate a guardian relationship.
- `POST /api/guardian/alerts` *(Auth)* — Manually dispatch an alert for one of the user's scans.
- `POST /api/guardian/alerts/{notification_id}/decision` *(Auth / Recipient)* — Record `stop`, `proceed`, or `reviewed` recommendation.

## Threat Intelligence, Campaigns & Registry
- `POST /api/reports` *(Auth)* — Submit a scam report (raw VPAs/phones masked; indicator hashed with SHA-256).
- `GET /api/reports` — List reports (filterable by `status`, `category`).
- `POST /api/reports/{report_id}/verify` *(Admin)* — Verify or reject a report; optionally anchor SHA-256 hash into the tamper-evident registry.
- `GET /api/threats` — Threat intelligence summary, category counts, blockchain registry integrity check, and recent hashed fingerprints.
- `GET /api/campaigns` — List stored reference and admin-created scam campaigns.
- `POST /api/campaigns` *(Admin)* — Create a new campaign pattern for TF-IDF matching.

## Administration
- `GET /api/admin/analytics` *(Admin)* — Real database totals, risk distribution, and scan type counts.
- `GET /api/admin/users` *(Admin)* — List registered users.
- `PATCH /api/admin/users/{user_id}` *(Admin)* — Enable/disable user or update role.
- `GET /api/admin/audit-logs` *(Admin)* — Recent security audit log records.
