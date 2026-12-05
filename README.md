# NexaDesk AI — Multi-Tenant AI Business Assistant SaaS (Website + Telegram)

A production-minded, multi-tenant AI Business Assistant SaaS platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, **Supabase (PostgreSQL + Auth + Storage + RLS + pgvector)**, **OpenAI Responses & Embeddings APIs**, and the **Official Telegram Bot API**.

## Core Capabilities

- **Multi-Tenant Organizations & RBAC**: Isolated workspaces per business with `owner`, `admin`, and `member` roles enforced via PostgreSQL Row Level Security (RLS) and server-side membership checks.
- **AI Engine & RAG Knowledge Base**: Upload PDF, DOCX, TXT, CSV, or Markdown documents into private Supabase Storage, extract & chunk text, embed with OpenAI Embeddings, and retrieve scoped context via `pgvector`.
- **Server-Verified AI Tools**: Knowledge search, product/service search, business info, operating hours, automatic lead capture, contact updates, and human handoff escalation.
- **Embeddable Website Chat Widget**: One-tag Shadow DOM chat widget (`public/widget.js`) with custom branding, allowed-domain origin validation, rate limiting, and persistent sessions.
- **Official Telegram Bot Integration**: Each organization connects its own BotFather token (validated via `getMe`, encrypted at rest with AES-256-GCM, secured with SHA-256 webhook secret tokens, and deduplicated via `telegram_updates`).
- **Unified Conversation Inbox & Human Handoff**: Manage Website and Telegram conversations in one dashboard; taking over pauses automated AI replies until explicitly resumed.
- **CRM-Lite, Real-Data Analytics, Subscriptions & Super-Admin**: Track leads (`new` → `converted`), view database-backed analytics, enforce plan quotas server-side, and monitor platform health via `/admin`.

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment**:
   Copy `.env.example` to `.env.local` and set your Supabase, OpenAI, Encryption, and Telegram webhook variables. See [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).
3. **Apply Supabase database migration & seed**:
   Run `supabase/migrations/20261204000001_initial_schema.sql` followed by `supabase/seed.sql` in your Supabase SQL Editor or via Supabase CLI (`supabase db push`).
4. **Run locally**:
   ```bash
   npm run dev
   ```
5. **Verify quality gates**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Documentation

- [PROJECT_STATUS.md](PROJECT_STATUS.md) — Phase-by-phase implementation status and verification results
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture and tenant isolation model
- [docs/DATABASE.md](docs/DATABASE.md) — Complete 19-table schema, pgvector RPC, and RLS design
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — Authenticated, public widget, and webhook endpoints
- [docs/TELEGRAM_SETUP.md](docs/TELEGRAM_SETUP.md) — BotFather setup and webhook security guide
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + Supabase production deployment checklist
- [docs/SECURITY.md](docs/SECURITY.md) — Security controls, encryption, and prompt-injection defense
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — Full environment variable reference
