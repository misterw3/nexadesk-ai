# API Documentation

## Authenticated Workspace Endpoints

All workspace endpoints require a valid Supabase session cookie and resolve the active organization server-side.

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET / POST` | `/api/organizations` | Authenticated | List user's organizations / Complete onboarding & create organization |
| `GET / PATCH` | `/api/organizations/current` | Member / Admin+ | Read or update current business settings |
| `GET / POST / PATCH / DELETE` | `/api/organizations/members` | Member / Admin+ | Manage team members & RBAC roles |
| `GET / PATCH` | `/api/profile` | Authenticated | Read or update own profile name (`is_super_admin` is never writable) |
| `GET / POST` | `/api/chatbots` | Member / Admin+ | List or create AI chatbots (enforces plan limit) |
| `GET / PATCH / DELETE` | `/api/chatbots/[chatbotId]` | Member / Admin+ | Read, update settings, or delete chatbot |
| `POST` | `/api/chat` | Member+ | Dashboard live AI test playground |
| `GET / POST` | `/api/knowledge` | Member / Admin+ | List/semantic search knowledge or upload file/text (enforces plan limit) |
| `GET / POST / DELETE` | `/api/knowledge/[documentId]` | Member / Admin+ | Inspect chunks, reprocess embeddings, or delete document |
| `GET / PUT` | `/api/widget/settings` | Member / Admin+ | Read or update website widget appearance & allowed domains |
| `GET / POST / DELETE` | `/api/telegram` | Member / Admin+ | List connected bots (no tokens returned), connect via BotFather token, or disconnect |
| `GET` | `/api/conversations` | Member+ | List conversations with `channel`, `status`, and `q` filters |
| `GET / PATCH / POST` | `/api/conversations/[conversationId]` | Member+ | Read messages, update status / human handoff, or send human reply |
| `GET` | `/api/contacts` | Member+ | List organization customer contacts |
| `GET / POST` | `/api/leads` | Member+ | List or create CRM leads |
| `PATCH / DELETE` | `/api/leads/[leadId]` | Member+ / Admin+ | Update lead status/details or delete lead |
| `GET` | `/api/analytics` | Member+ | Real-data analytics (`preset=today|7d|30d` or `from`/`to`) |
| `GET` | `/api/subscription` | Member+ | Current plan, live quota usage, and active plan catalog |
| `GET / PATCH` | `/api/admin/overview` | Super Admin | Platform overview, system health, audit logs, and plan quota updates |

## Public & Webhook Endpoints

| Method | Path | Security | Description |
| --- | --- | --- | --- |
| `GET` | `/api/widget/config?chatbotId=PUBLIC_ID` | Origin allowlist + Rate limit | Public widget branding configuration |
| `POST` | `/api/widget/chat` | Origin allowlist + Rate limit + Zod | Website visitor chat endpoint |
| `POST` | `/api/webhooks/telegram/[connectionId]` | `X-Telegram-Bot-Api-Secret-Token` + Idempotency | Official Telegram Bot API webhook receiver |
| `POST` | `/api/webhooks/payments/midtrans` | SHA-512 `signature_key` + Idempotency | Midtrans payment notification webhook |
| `POST` | `/api/webhooks/payments/xendit` | `x-callback-token` + Idempotency | Xendit invoice webhook |
