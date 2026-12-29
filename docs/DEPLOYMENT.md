# KAAVAL Deployment Guide

## 1. Environment Variables
Set the following environment variables on your backend host (never commit `.env` files):

| Variable | Required | Notes |
| --- | --- | --- |
| `SECRET_KEY` | Yes (prod) | Strong random string (32+ chars) for JWT signing |
| `DATABASE_URL` | Yes | SQLite locally (`sqlite:///./kaaval.db`); PostgreSQL in production (`postgresql+psycopg2://user:pass@host:5432/kaaval`) |
| `CORS_ORIGINS` | Yes | Exact comma-separated frontend origins (e.g., `https://kaaval.example.com`) |
| `SEED_DEMO_DATA` | Recommended `false` in prod | Prevents seeding default demo admin credentials in production |
| `GEMINI_API_KEY` | Optional | Enables optional natural-language phrasing enhancement |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | Optional | Enables email delivery for Family Guardian alerts |
| `BLOCKCHAIN_MODE` | Optional | Defaults to `mock` (local hash chain) |

## 2. Database Migration to PostgreSQL
Install `psycopg2-binary` (or `psycopg[binary]`) and set `DATABASE_URL` to your PostgreSQL connection string. SQLAlchemy automatically disables SQLite-specific `check_same_thread` and enables `pool_pre_ping`.

## 3. Backend Deployment
```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 2
```
Terminate TLS via a reverse proxy (Nginx, Caddy, Cloudflare, Render, Railway, or Fly.io).

## 4. Frontend Deployment
Set `VITE_API_BASE_URL` to your deployed backend HTTPS origin (for example `https://api.kaaval.example.com`), then build:
```bash
cd frontend
npm ci
npm run build
```
Serve `frontend/dist/` using any static host (Vercel, Netlify, Cloudflare Pages, or Nginx) with SPA fallback rewriting unknown paths to `index.html`.

## 5. Production Security Checklist
- Replace `SECRET_KEY` and disable `SEED_DEMO_DATA=false` (or rotate admin password immediately).
- Serve exclusively over HTTPS so browser camera QR scanning works on mobile devices.
- Restrict `CORS_ORIGINS` to your exact frontend domain(s).
- Use a shared store (e.g., Redis) for rate limiting if scaling beyond a single backend instance.
- Keep `GEMINI_API_KEY`, SMTP credentials, and database URLs server-side only.
