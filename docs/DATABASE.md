# Database Schema & Security Design

Migration file: `supabase/migrations/20261204000001_initial_schema.sql`  
Seed file: `supabase/seed.sql`

## Core Tables (19 + Payment Idempotency)

1. `profiles` — Synced with `auth.users` via trigger; includes `is_super_admin` protected against client self-escalation by `prevent_super_admin_self_escalation()`.
2. `organizations` — Tenant profile, category, description, contact info, operating hours, default language.
3. `organization_members` — Membership join table with `role` (`owner`, `admin`, `member`) and unique `(organization_id, user_id)`.
4. `chatbots` — Tenant AI assistants with unique `public_id` (`cb_<hex>`) for safe widget embedding.
5. `chatbot_settings` — System prompt, tone, welcome/fallback messages, model, temperature, feature toggles (`enable_rag`, `enable_lead_capture`, `enable_human_handoff`).
6. `knowledge_documents` — Metadata and indexing status (`pending`, `processing`, `indexed`, `failed`) for private Storage files.
7. `knowledge_chunks` — Extracted text chunks with `vector(1536)` embeddings and HNSW cosine index.
8. `contacts` — Customer profiles keyed by `visitor_id` (Website) or `telegram_user_id` (Telegram).
9. `conversations` — Channel-agnostic threads with `status` (`open`, `waiting`, `resolved`), `human_handoff_active`, and `assigned_to`.
10. `messages` — Full message log (`customer`, `assistant`, `human_agent`, `system`) with token counts, latency (`response_time_ms`), and RAG chunk metrics.
11. `leads` — CRM-lite pipeline (`new`, `contacted`, `qualified`, `converted`, `lost`).
12. `telegram_connections` — Encrypted bot tokens (`encrypted_bot_token`), hashed webhook secrets (`webhook_secret_hash`), bot metadata, and webhook URL.
13. `telegram_updates` — Idempotency table with unique `(connection_id, update_id)` to prevent duplicate Telegram processing.
14. `telegram_message_logs` — Inbound/outbound delivery status log.
15. `widget_configurations` — Embed styling, welcome text, `enabled` flag, and `allowed_domains[]`.
16. `usage_records` — Token and event accounting (`chat_completion`, `embedding`, `rag_retrieval`, etc.).
17. `subscription_plans` — Database-driven plan quotas (`starter`, `professional`, `enterprise`).
18. `subscriptions` — Active plan assignment per organization.
19. `audit_logs` — Security and administrative action trail.
20. `payment_webhook_events` — Idempotency store for Midtrans and Xendit callbacks.

## Private Storage

Bucket `knowledge-documents` is configured as **private** (`public = false`, 10 MB limit) with Storage RLS policies restricting reads to organization members and writes/deletes to organization owners/admins using the folder prefix `{organization_id}/...`.
