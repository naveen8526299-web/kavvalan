# KAAVAL Android — Architecture & Module Guide

**Tagline:** *Before you pay, ask Kaaval.*  
**Pattern:** MVVM + Clean Architecture (multi-module Gradle Kotlin DSL + Jetpack Compose + Material 3)

## Existing Repository Inventory (Preserved Untouched)
- **Web App (`frontend/`):** React + Vite + TypeScript + Tailwind v4, Light-default + Dark mode, EN/தமிழ்/Tanglish, Offline Guardian, Web Share Target (`manifest.webmanifest` + `sw.js`), Smart Clipboard, Learn Safety Academy.
- **Backend API (`backend/`):** Python FastAPI + SQLAlchemy (SQLite local, PostgreSQL-ready via `DATABASE_URL`). Endpoints consumed by Android: `GET /api/health`, `POST /api/analyze/message`, `POST /api/analyze/url`, `POST /api/analyze/vpa`, `POST /api/analyze/qr`, `GET /api/threats`.
- **Chrome Extension (`extensions/chrome/`):** Least-privilege Manifest V3 extension (`contextMenus`, `activeTab`, `storage`).
- **ML (`ml/`):** Synthetic dataset + scikit-learn TF-IDF + LogisticRegression baseline script.
- **Blockchain Prototype (`blockchain/`):** Clearly labeled simulated local SHA-256 hash chain + reference Solidity contract.

## Android Module Dependency Graph

```text
:app (MainActivity, NavGraph, QuickTile, Widget, DI container, Manifest)
 ├── :feature-home      (Home dashboard, Onboarding, Safety Academy)
 ├── :feature-scan      (CameraX + ML Kit QR, Image Picker, Clipboard, Manual check)
 ├── :feature-share     (ACTION_SEND / ACTION_SEND_MULTIPLE preview & consent gate)
 ├── :feature-analysis  (RiskGauge, Action/Consistency cards, Highlights, Voice Guardian)
 ├── :feature-history   (Room-backed search/filter history & bookmarks)
 ├── :feature-family    (Trusted contacts, consent, simulated STOP/VERIFY alerts)
 ├── :feature-settings  (Language, Light/Dark, Elderly text, Voice rate, Privacy/About)
 ├── :data              (Room DB, DataStore, OkHttp/Retrofit FastAPI client, Repositories)
 ├── :domain            (Pure Kotlin models, 3 offline intelligence engines, UPI/URL parsers)
 ├── :security          (Android Keystore AES-GCM, Credential Redactor, Share Input Validator)
 └── :core              (Material 3 KaavalTheme, Typography, VoiceGuardian TTS, shared UI)
```

## Privacy & Platform Boundaries
- **Zero hidden surveillance:** No `READ_SMS`, `RECEIVE_SMS`, `BIND_NOTIFICATION_LISTENER_SERVICE`, or `AccessibilityService`.
- **Explicit user action:** Share sheets, QR scanning, and clipboard reads require direct user intent.
- **Consent before network:** Shared content previews locally first; online checks run only when the user opts in.
- **Honest limitations:** Cannot intercept or block transactions inside Google Pay, PhonePe, or Paytm; offline checks never claim live domain reputation verification.
