# Environment Variables Reference

Copy `.env.example` to `.env.local` for local development or configure in Vercel Project Settings for production.

| Variable | Visibility | Required | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Yes | Supabase publishable / anon key |
| `SUPABASE_SECRET_KEY` | **Server-only** | Yes | Supabase service role / secret key (used only in verified server routes/webhooks) |
| `OPENAI_API_KEY` | **Server-only** | Yes (for AI) | OpenAI API key for Responses API and Embeddings API |
| `OPENAI_MODEL` | Server-only | Optional | Default chat model (default: `gpt-4o-mini`) |
| `OPENAI_EMBEDDING_MODEL` | Server-only | Optional | Default embedding model (default: `text-embedding-3-small`) |
| `APP_URL` | Server-only | Yes | Canonical app URL (e.g., `http://localhost:3000` or `https://yourdomain.com`) |
| `ENCRYPTION_KEY` | **Server-only** | Yes (for Telegram) | 32+ char (or 64 hex char) key for AES-256-GCM bot token encryption |
| `TELEGRAM_WEBHOOK_BASE_URL` | Server-only | Yes (for Telegram) | Public HTTPS base URL for Telegram webhooks |
| `MIDTRANS_SERVER_KEY` | **Server-only** | Optional | Midtrans server key for SHA-512 webhook signature verification |
| `MIDTRANS_CLIENT_KEY` | Server-only | Optional | Midtrans client key |
| `MIDTRANS_IS_PRODUCTION` | Server-only | Optional | `true` or `false` |
| `XENDIT_SECRET_KEY` | **Server-only** | Optional | Xendit API secret key |
| `XENDIT_WEBHOOK_VERIFICATION_TOKEN` | **Server-only** | Optional | Xendit `x-callback-token` verification secret |
