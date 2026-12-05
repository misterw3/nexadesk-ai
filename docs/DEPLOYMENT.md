# Deployment Guide (Vercel + Supabase)

## 1. Supabase Setup

1. Create a Supabase project.
2. In the **SQL Editor**, run:
   - `supabase/migrations/20261204000001_initial_schema.sql`
   - `supabase/seed.sql`
3. Verify the `pgvector` extension (`vector`) and the private storage bucket `knowledge-documents` were created.
4. In **Authentication → URL Configuration**, set:
   - Site URL: `https://your-domain.com`
   - Redirect URLs: `https://your-domain.com/auth/callback`
5. To grant Super-Admin access to a platform operator, run once in SQL Editor (never via client API):
   ```sql
   update public.profiles set is_super_admin = true where email = 'admin@yourdomain.com';
   ```

## 2. Vercel Deployment

1. Import the repository into Vercel.
2. Configure all required environment variables from `.env.example` (never prefix `SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, or `ENCRYPTION_KEY` with `NEXT_PUBLIC_`).
3. Set `APP_URL` and `TELEGRAM_WEBHOOK_BASE_URL` to your production HTTPS domain.
4. Deploy and verify:
   - Register an account and complete the 7-step onboarding wizard.
   - Upload a test knowledge document and verify `status = indexed`.
   - Test the Website Widget embed on an external page.
   - Connect a Telegram BotFather bot and send a message.

## 3. Backup & Operations

- Enable Supabase Point-in-Time Recovery (PITR) or daily automated backups for PostgreSQL.
- Monitor `audit_logs`, `telegram_message_logs`, and `usage_records` via `/admin`.
- Rotate `ENCRYPTION_KEY` only with a coordinated re-encryption migration of `telegram_connections.encrypted_bot_token`.
