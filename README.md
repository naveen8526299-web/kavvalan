# KAAVAL (காவல்)

> **Think Before You Pay. Let KAAVAL Protect You.**
> *Your AI Guardian for Every UPI Payment.*

KAAVAL is a full-stack, AI-assisted financial cybersecurity web application built for **Blockchain, Cybersecurity & FinTech** (Hackathon Target: January 3, 2027). It helps elderly users, first-time UPI users, students, families, and everyday digital payment users identify suspicious SMS/WhatsApp messages, URLs, and QR codes before sending money.

> **Important Safety Notice:** KAAVAL provides explainable risk guidance using deterministic weighted indicators (0–100 heuristic risk index, *not* a fraud probability). It **never** initiates payments, **never** stores UPI PINs/OTPs/passwords/CVVs, **never** treats an unfamiliar UPI ID format as fraud on its own, and **cannot** directly block transactions inside Google Pay, PhonePe, or Paytm.

---

## Features

- **Message Scanner** — Detects UPI PIN/OTP requests, remote-access apps (AnyDesk, TeamViewer), account-blocking threats, urgency pressure, refund/cashback deception, fake bank/KYC impersonation, unverified customer-care numbers, and embedded phishing links.
- **SSRF-Safe URL Scanner** — Static URL inspection (HTTPS usage, raw IP hosts, `@` redirect tricks, punycode/IDN homographs, URL shorteners, high-abuse TLDs, brand lookalike Levenshtein matching, sensitive keywords, unusual ports). **Never** fetches or visits user-provided URLs.
- **QR & UPI URI Scanner** — Live camera scanning (`html5-qrcode`), image upload decoding (`OpenCV` server-side with `jsQR` browser fallback), and manual UPI URI parsing (`pa`, `pn`, `am`, `cu`, `tn`, etc.).
- **Bilingual Explanations (English & தமிழ்)** — Plain-language summaries, per-indicator explanations, and safety actions in both English and Tamil (`Noto Sans Tamil`). Optional Gemini API phrasing enhancement with automatic rule-based fallback (sensitive credentials are redacted before any external call).
- **Family Guardian Mode** — Invite trusted family contacts, accept/decline invitations, configure HIGH/CRITICAL alert preferences and consent settings, send alerts (SMTP email when configured, automatic in-app fallback), and let guardians record `STOP` / `PROCEED` recommendations.
- **Threat Intelligence & Reports** — Submit masked/hashed scam reports, distinguish verified submissions from pending and clearly labeled **DEMO** entries, and review reports via the Admin Dashboard.
- **Campaign Fingerprinting** — `scikit-learn` TF-IDF + cosine similarity comparing incoming messages against stored reference campaigns. Similarity alone never classifies a message as fraudulent.
- **Optional Blockchain Scam Fingerprint Registry** — Tamper-evident local SHA-256 hash chain (`mode="mock"`, zero PII/raw VPAs stored) plus reference Solidity contract (`blockchain/contracts/KaavalScamRegistry.sol`).
- **Role-Based Auth & Audit Logging** — `bcrypt` password hashing, JWT authentication, sliding-window rate limiting, strict CORS, security headers, and audit logs.
- **Demo Mode** — Instant one-click test scenarios (`Fake Bank Officer`, `Fake KYC Update`, `Suspicious Collect Request`, `Fake Electricity Bill`, `Suspicious Refund Message`, `Normal College Announcement`).

---

## Project Structure

```text
codathon/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS
│   └── src/
│       ├── components/        # RiskGauge, RiskBadge, AnalysisResultPanel
│       ├── hooks/             # useAuth, useLanguage
│       ├── i18n/              # English & Tamil UI strings + demo scenarios
│       ├── layouts/           # Responsive AppLayout shell
│       ├── pages/             # Landing, Auth, Dashboard, Scanners, Guardian, Threats, Campaigns, Profile, Admin
│       ├── services/          # Typed REST API client
│       ├── styles/            # Tailwind v4 + Obsidian Sentinel theme tokens
│       └── types/             # Shared TypeScript interfaces
├── backend/
│   ├── main.py                # FastAPI entrypoint, middleware, lifespan seeding
│   └── app/
│       ├── config.py          # Pydantic Settings (.env)
│       ├── database/          # SQLAlchemy engine/session (SQLite local, PostgreSQL-ready)
│       ├── models/            # Relational ORM entities
│       ├── routes/            # Health, Auth, Analyze, Scans, Guardian, Threats, Admin
│       ├── schemas/           # Strict Pydantic request/response models
│       ├── security/          # bcrypt auth, JWT, sanitizer/redactor, rate limiter, audit logs
│       └── services/          # Detection engine, TF-IDF matcher, explanations, notifications, blockchain, seeding
├── ml/
│   ├── dataset/               # Synthetic sample messages CSV
│   ├── models/                # Generated baseline joblib artifact (gitignored)
│   └── training/              # Reproducible TF-IDF + LogisticRegression training script
├── blockchain/
│   ├── contracts/             # KaavalScamRegistry.sol (reference Solidity contract)
│   └── scripts/               # Local mock hash-chain integrity verifier CLI
├── tests/                     # pytest detection engine + REST API integration tests
├── docs/                      # API & Deployment guides
├── requirements.txt
├── pytest.ini
├── .env.example
└── .gitignore
```

---

## Quick Start (Local Development)

### Prerequisites
- Python **3.11+** (tested on Python 3.13)
- Node.js **18+** & npm
- Optional: `uv` for fast Python virtual environments

### 1. Configure Environment
```bash
cp .env.example .env
```
Update `SECRET_KEY` for non-development usage. Optional keys (`GEMINI_API_KEY`, `SMTP_*`, `BLOCKCHAIN_*`) can remain blank — KAAVAL automatically falls back to deterministic rule-based explanations, in-app notifications, and the simulated local hash chain.

### 2. Install & Run Backend (FastAPI)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run API server (creates SQLite DB & seeds clearly labeled demo data on startup)
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/health`

### 3. Install & Run Frontend (React + Vite)
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
- Frontend app: `http://127.0.0.1:5173`
- Vite proxies `/api` requests automatically to `http://127.0.0.1:8000`.

### 4. Local Demo Admin Account
Created automatically when `SEED_DEMO_DATA=true` (for local evaluation only — change in production):
- **Email:** `admin@kaaval.app`
- **Password:** `KaavalAdmin!2027`

---

## Testing & Verification Commands

```bash
# Run automated backend unit + API integration tests
.venv/bin/python -m pytest tests/ -v

# Verify simulated hash-chain registry integrity
.venv/bin/python -m blockchain.scripts.verify_registry

# Train optional baseline scikit-learn model on synthetic dataset
.venv/bin/python ml/training/train_baseline.py

# Type-check & build production frontend bundle
npm --prefix frontend run build
```

---

## Documentation
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

## Known Limitations & External Dependencies
- **Optional Gemini API:** When `GEMINI_API_KEY` is unset, KAAVAL uses its built-in deterministic bilingual rule-based explanations.
- **Optional Email Alerts:** When `SMTP_HOST` / `SMTP_USER` are unset, Family Guardian alerts are delivered as in-app notifications (`delivery_status: "fallback_in_app"`).
- **Optional Web3 Anchoring:** Default `BLOCKCHAIN_MODE=mock` uses a local SHA-256 hash chain stored in SQLite/PostgreSQL. Even when `BLOCKCHAIN_MODE=web3` is set, live transaction broadcasting requires adding a Web3 provider/signer implementation and funded testnet wallet.
- **Live Camera QR:** Requires HTTPS or `localhost` and user browser camera permission; QR image upload and manual URI inspection always work as fallbacks.
- **No Bank/NPCI Blocking:** KAAVAL cannot directly intercept or block transactions inside third-party UPI apps.
