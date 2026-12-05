# System Architecture

## High-Level Overview

NexaDesk AI is a modular, multi-tenant Next.js 16 (App Router) application backed by Supabase PostgreSQL (with `pgvector` and Row Level Security) and OpenAI Responses & Embeddings APIs.

```
Customer Channels                         Next.js 16 Server                         Data & AI Layer
-----------------                         -----------------                         ---------------
Website Visitor  --[widget.js]-->  /api/widget/{config,chat}  --+
                                                                |--> chatbot.service --> OpenAI Responses API
Telegram User    --[Telegram]--->  /api/webhooks/telegram/[id] -+         |          --> AI Tools (scoped)
                                                                          |          --> knowledge.service (pgvector)
Business Admin   --[Browser]---->  /(dashboard)/* + /api/*   ---+         v
                                                                   Supabase PostgreSQL (RLS + pgvector)
Super Admin      --[Browser]---->  /admin + /api/admin/*     ---+  Supabase Auth + Private Storage
```

## Directory Structure

- `app/(auth)/` — Login, register, forgot-password, reset-password, and `/auth/callback`
- `app/onboarding/` — 7-step guided organization & chatbot setup wizard
- `app/(dashboard)/` — Authenticated multi-tenant workspace (Overview, AI Chatbot, Conversations, Knowledge Base, Website Widget, Telegram, Contacts & Leads, Analytics, Team, Subscription, Settings, Profile)
- `app/admin/` — Server-verified Super-Admin control panel
- `app/api/` — Authenticated REST route handlers, public widget APIs, Telegram webhook receiver, and Midtrans/Xendit payment webhooks
- `lib/supabase/` — Browser, Server, Admin, and Proxy session clients
- `lib/security/` — Auth context & RBAC (`auth-context.ts`), AES-256-GCM encryption (`encryption.ts`), origin allowlist (`origin.ts`), and rate limiting (`rate-limit.ts`)
- `lib/ai/` — OpenAI client, hardened system prompt builder, and server-verified tool definitions/executor
- `lib/rag/` — Document text extractor (PDF, DOCX, TXT, CSV, MD) and semantic overlapping chunker
- `lib/telegram/` — Official Telegram Bot API HTTP client, webhook secret verification, and update normalizer
- `services/` — Business logic services (`chatbot.service.ts`, `knowledge.service.ts`, `telegram.service.ts`, `analytics.service.ts`, `subscription.service.ts`)
- `public/widget.js` — Zero-dependency Shadow DOM embeddable website chat widget
- `supabase/` — SQL migrations and seed data

## Tenant Isolation Strategy

1. **Server-Side Org Resolution**: `requireOrgAccess()` verifies the authenticated user via Supabase Auth (`getUser()`), loads their `organization_members` rows, and resolves the active organization from an HttpOnly cookie (`aba_active_org`) or `profiles.default_organization_id`. Client-supplied `organization_id` values are never trusted without explicit membership verification.
2. **Database RLS**: All 19 tables enable Row Level Security using `is_org_member(organization_id)` and `has_org_role(organization_id, roles)`.
3. **Scoped Privileged Queries**: Public endpoints (Widget API, Telegram Webhook) use `createAdminClient()` only after resolving the exact `organization_id` from `chatbots.public_id` or `telegram_connections.id` + secret verification, and filter every query by `organization_id`.
4. **Scoped RAG**: `match_knowledge_chunks(p_organization_id, ...)` requires `p_organization_id` and joins only `indexed` documents owned by that organization.
