-- ==============================================================================
-- AI Business Assistant SaaS — Seed Data
-- Seeds default subscription plans (Starter, Professional, Enterprise).
-- Safe to run multiple times (idempotent ON CONFLICT DO UPDATE).
-- ==============================================================================

insert into public.subscription_plans (
  code,
  name,
  description,
  price_monthly_idr,
  price_monthly_usd,
  max_chatbots,
  max_documents,
  max_team_members,
  max_monthly_conversations,
  max_monthly_ai_tokens,
  max_telegram_connections,
  allow_widget_customization,
  is_active
)
values
  (
    'starter',
    'Starter',
    'Ideal for small businesses getting started with 24/7 AI customer support on Website and Telegram.',
    299000,
    19,
    1,
    15,
    3,
    1000,
    750000,
    1,
    false,
    true
  ),
  (
    'professional',
    'Professional',
    'For growing teams needing multiple chatbots, deeper knowledge bases, custom branding, and CRM workflows.',
    799000,
    49,
    5,
    100,
    15,
    10000,
    5000000,
    5,
    true,
    true
  ),
  (
    'enterprise',
    'Enterprise',
    'High-volume multi-channel automation with generous limits, priority support, and custom integrations.',
    2499000,
    149,
    25,
    1000,
    100,
    100000,
    30000000,
    25,
    true,
    true
  )
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  price_monthly_idr = excluded.price_monthly_idr,
  price_monthly_usd = excluded.price_monthly_usd,
  max_chatbots = excluded.max_chatbots,
  max_documents = excluded.max_documents,
  max_team_members = excluded.max_team_members,
  max_monthly_conversations = excluded.max_monthly_conversations,
  max_monthly_ai_tokens = excluded.max_monthly_ai_tokens,
  max_telegram_connections = excluded.max_telegram_connections,
  allow_widget_customization = excluded.allow_widget_customization,
  is_active = excluded.is_active;
