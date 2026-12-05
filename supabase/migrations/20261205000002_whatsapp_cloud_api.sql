-- ==============================================================================
-- Migration: Official WhatsApp Cloud API (Meta) Multi-Tenant Integration
-- Safe to run multiple times (idempotent).
-- ==============================================================================

-- 1. Extend channel_type enum with 'whatsapp'
alter type public.channel_type add value if not exists 'whatsapp';

-- 2. Add WhatsApp identifier to contacts
alter table public.contacts
  add column if not exists whatsapp_wa_id text;

create index if not exists idx_contacts_whatsapp_wa_id
  on public.contacts(organization_id, whatsapp_wa_id);

-- 3. Create whatsapp_connections table (Access Token & App Secret encrypted AES-256-GCM)
create table if not exists public.whatsapp_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid not null references public.chatbots(id) on delete cascade,
  phone_number_id text not null,
  waba_id text,
  display_phone_number text,
  verified_name text,
  encrypted_access_token text not null,
  encrypted_app_secret text,
  verify_token_hash text not null,
  webhook_url text,
  status text not null default 'connected' check (status in ('connected', 'disconnected', 'error')),
  last_error text,
  connected_at timestamptz default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, phone_number_id)
);

create index if not exists idx_whatsapp_conn_org_id
  on public.whatsapp_connections(organization_id);

drop trigger if exists trg_whatsapp_conn_updated_at on public.whatsapp_connections;
create trigger trg_whatsapp_conn_updated_at
  before update on public.whatsapp_connections
  for each row execute function public.handle_updated_at();

-- 4. Create whatsapp_message_logs table (also enforces idempotency per wa_message_id)
create table if not exists public.whatsapp_message_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid not null references public.whatsapp_connections(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  direction text not null check (direction in ('inbound', 'outbound')),
  wa_id text not null,
  wa_message_id text not null,
  status text not null default 'received' check (status in ('received', 'sent', 'failed')),
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (connection_id, wa_message_id)
);

create index if not exists idx_whatsapp_msg_logs_org_id
  on public.whatsapp_message_logs(organization_id, created_at desc);

-- 5. Enable Row Level Security & Policies
alter table public.whatsapp_connections enable row level security;
alter table public.whatsapp_message_logs enable row level security;

drop policy if exists "Members can view whatsapp connections" on public.whatsapp_connections;
create policy "Members can view whatsapp connections" on public.whatsapp_connections
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

drop policy if exists "Owners and admins can manage whatsapp connections" on public.whatsapp_connections;
create policy "Owners and admins can manage whatsapp connections" on public.whatsapp_connections
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

drop policy if exists "Members can view whatsapp message logs" on public.whatsapp_message_logs;
create policy "Members can view whatsapp message logs" on public.whatsapp_message_logs
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

-- 6. Grants for Supabase API roles
grant all on public.whatsapp_connections to service_role;
grant all on public.whatsapp_message_logs to service_role;
grant select, insert, update, delete on public.whatsapp_connections to authenticated;
grant select on public.whatsapp_message_logs to authenticated;
