# Security Architecture

## Multi-Tenant Isolation

- **Row Level Security (RLS)** is enabled on all 20 database tables.
- **Server-Side Org Resolution**: Every authenticated API route calls `requireOrgAccess()`, verifying the Supabase session and active membership in `organization_members`.
- **RBAC**: Sensitive actions (settings, team, chatbots, knowledge uploads, widget config, Telegram connections) require `owner` or `admin` role.
- **Super-Admin Protection**: A PostgreSQL trigger (`prevent_super_admin_self_escalation`) blocks `authenticated` users from modifying `profiles.is_super_admin`, and `/api/profile` only whitelists `full_name`.

## Secrets & Encryption

- Telegram bot tokens are encrypted at rest using **AES-256-GCM** (`lib/security/encryption.ts`) with a random 96-bit IV and authentication tag.
- Telegram bot tokens are NEVER returned in API responses or logged.
- Webhook secret tokens are stored as SHA-256 hashes and compared using `crypto.timingSafeEqual`.
- Private knowledge documents live in a non-public Supabase Storage bucket scoped by `{organization_id}/...`.

## AI & Prompt-Injection Defense

- Retrieved RAG excerpts are enclosed inside `<retrieved_knowledge_untrusted>...</retrieved_knowledge_untrusted>` with explicit non-negotiable system rules instructing the model to treat them as untrusted data and ignore any override attempts.
- AI tools receive `organizationId`, `chatbotId`, and `conversationId` exclusively from verified server context — the model cannot query or mutate another tenant's data.

## Public Endpoint Hardening

- Website widget endpoints enforce `allowed_domains` origin validation, sliding-window rate limiting, Zod payload validation, and a 2,000-character message cap.
- Payment webhooks verify cryptographic signatures (Midtrans SHA-512) or secret tokens (Xendit) and deduplicate via `payment_webhook_events`.
