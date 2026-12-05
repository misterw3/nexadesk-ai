-- ==============================================================================
-- Migration: Organization BYOK (Bring Your Own AI API Key) & Midtrans Orders
-- Safe to run multiple times (idempotent).
-- ==============================================================================

-- 1. Add per-organization encrypted AI provider credentials to organizations
alter table public.organizations
  add column if not exists ai_provider text not null default 'platform'
    check (ai_provider in ('platform', 'openai', 'gemini', 'groq', 'custom')),
  add column if not exists ai_base_url text,
  add column if not exists ai_model text,
  add column if not exists ai_embedding_model text,
  add column if not exists encrypted_ai_api_key text;

-- 2. Create payment_orders table to track Midtrans / Xendit checkout sessions
create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  created_by uuid references public.profiles(id) on delete set null,
  provider text not null default 'midtrans' check (provider in ('midtrans', 'xendit')),
  amount_idr integer not null check (amount_idr > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'canceled')),
  snap_token text,
  redirect_url text,
  paid_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payment_orders_org_id on public.payment_orders(organization_id, created_at desc);

drop trigger if exists trg_payment_orders_updated_at on public.payment_orders;
create trigger trg_payment_orders_updated_at
  before update on public.payment_orders
  for each row execute function public.handle_updated_at();

alter table public.payment_orders enable row level security;

drop policy if exists "Members can view org payment orders" on public.payment_orders;
create policy "Members can view org payment orders" on public.payment_orders
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

-- Ensure API roles have grants on the new table
grant all on public.payment_orders to service_role;
grant select on public.payment_orders to authenticated;
