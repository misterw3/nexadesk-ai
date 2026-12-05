-- ==============================================================================
-- AI Business Assistant SaaS — Initial Multi-Tenant Schema Migration
-- Includes all 19 core tables, pgvector extension, indexes, triggers,
-- helper functions, Row Level Security (RLS) policies, and Storage policies.
-- ==============================================================================

-- 1. Extensions
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 2. Enum Types
do $$ begin
  create type public.organization_role as enum ('owner', 'admin', 'member');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.business_category as enum (
    'property_real_estate',
    'automotive_dealership',
    'ecommerce',
    'restaurant_cafe',
    'education_courses',
    'travel_tourism',
    'professional_services',
    'hotel_hospitality',
    'retail_store',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.channel_type as enum ('website', 'telegram');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.conversation_status as enum ('open', 'waiting', 'resolved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.message_sender_type as enum ('customer', 'assistant', 'human_agent', 'system');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.document_status as enum ('pending', 'processing', 'indexed', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lead_status as enum ('new', 'contacted', 'qualified', 'converted', 'lost');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.telegram_connection_status as enum ('connected', 'disconnected', 'error');
exception when duplicate_object then null; end $$;

-- 3. Utility Trigger Function for updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ==============================================================================
-- TABLE 1: profiles
-- ==============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  is_super_admin boolean not null default false,
  default_organization_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Protect is_super_admin from client self-promotion
create or replace function public.prevent_super_admin_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) = 'authenticated' then
    if new.is_super_admin is distinct from old.is_super_admin then
      raise exception 'Forbidden: cannot modify super_admin privilege';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_prevent_super_admin_escalation on public.profiles;
create trigger trg_prevent_super_admin_escalation
  before update on public.profiles
  for each row execute function public.prevent_super_admin_self_escalation();

-- Auto-create profile on auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ==============================================================================
-- TABLE 2: organizations
-- ==============================================================================
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category public.business_category not null default 'other',
  description text,
  website_url text,
  phone text,
  email text,
  address text,
  operating_hours jsonb default '{}'::jsonb,
  logo_url text,
  default_language text not null default 'auto' check (default_language in ('id', 'en', 'auto')),
  onboarding_completed boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles
  drop constraint if exists profiles_default_organization_id_fkey;
alter table public.profiles
  add constraint profiles_default_organization_id_fkey
  foreign key (default_organization_id) references public.organizations(id) on delete set null;

create index if not exists idx_organizations_slug on public.organizations(slug);

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 3: organization_members
-- ==============================================================================
create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.organization_role not null default 'member',
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, user_id)
);

create index if not exists idx_org_members_org_id on public.organization_members(organization_id);
create index if not exists idx_org_members_user_id on public.organization_members(user_id);

drop trigger if exists trg_org_members_updated_at on public.organization_members;
create trigger trg_org_members_updated_at
  before update on public.organization_members
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 4: chatbots
-- ==============================================================================
create table if not exists public.chatbots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  public_id text not null unique default ('cb_' || encode(gen_random_bytes(12), 'hex')),
  name text not null,
  description text,
  is_active boolean not null default true,
  primary_channel text not null default 'both' check (primary_channel in ('website', 'telegram', 'both')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_chatbots_org_id on public.chatbots(organization_id);
create index if not exists idx_chatbots_public_id on public.chatbots(public_id);

drop trigger if exists trg_chatbots_updated_at on public.chatbots;
create trigger trg_chatbots_updated_at
  before update on public.chatbots
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 5: chatbot_settings
-- ==============================================================================
create table if not exists public.chatbot_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid not null unique references public.chatbots(id) on delete cascade,
  system_prompt text not null default 'You are a helpful, professional AI business assistant.',
  tone text not null default 'professional' check (tone in ('professional', 'friendly', 'formal', 'concise')),
  welcome_message text not null default 'Hello! How can I help you today?',
  fallback_message text not null default 'I do not have verified information on that right now. Would you like me to connect you with our team?',
  supported_languages text[] not null default array['id', 'en'],
  model text not null default 'gpt-4o-mini',
  temperature numeric(3,2) not null default 0.30 check (temperature >= 0 and temperature <= 1),
  max_tokens integer not null default 800 check (max_tokens >= 100 and max_tokens <= 4096),
  enable_lead_capture boolean not null default true,
  enable_human_handoff boolean not null default true,
  enable_rag boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_chatbot_settings_org_id on public.chatbot_settings(organization_id);

drop trigger if exists trg_chatbot_settings_updated_at on public.chatbot_settings;
create trigger trg_chatbot_settings_updated_at
  before update on public.chatbot_settings
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 6: knowledge_documents
-- ==============================================================================
create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid references public.chatbots(id) on delete set null,
  title text not null,
  file_name text not null,
  file_type text not null,
  file_size integer not null check (file_size >= 0),
  storage_path text not null,
  status public.document_status not null default 'pending',
  chunk_count integer not null default 0,
  error_message text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  indexed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_knowledge_docs_org_id on public.knowledge_documents(organization_id);
create index if not exists idx_knowledge_docs_status on public.knowledge_documents(organization_id, status);

drop trigger if exists trg_knowledge_docs_updated_at on public.knowledge_documents;
create trigger trg_knowledge_docs_updated_at
  before update on public.knowledge_documents
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 7: knowledge_chunks (with pgvector 1536 dims for text-embedding-3-small)
-- ==============================================================================
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  token_count integer not null default 0,
  embedding vector(1536),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_knowledge_chunks_org_id on public.knowledge_chunks(organization_id);
create index if not exists idx_knowledge_chunks_doc_id on public.knowledge_chunks(document_id);
create index if not exists idx_knowledge_chunks_embedding_hnsw
  on public.knowledge_chunks
  using hnsw (embedding vector_cosine_ops);

-- ==============================================================================
-- TABLE 8: contacts
-- ==============================================================================
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  telegram_user_id text,
  telegram_username text,
  visitor_id text,
  source_channel public.channel_type not null default 'website',
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_contacts_org_id on public.contacts(organization_id);
create index if not exists idx_contacts_telegram_user on public.contacts(organization_id, telegram_user_id);
create index if not exists idx_contacts_visitor_id on public.contacts(organization_id, visitor_id);

drop trigger if exists trg_contacts_updated_at on public.contacts;
create trigger trg_contacts_updated_at
  before update on public.contacts
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 9: conversations
-- ==============================================================================
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid not null references public.chatbots(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  channel public.channel_type not null,
  external_chat_id text,
  status public.conversation_status not null default 'open',
  human_handoff_active boolean not null default false,
  handoff_reason text,
  assigned_to uuid references public.profiles(id) on delete set null,
  last_message_at timestamptz not null default timezone('utc', now()),
  last_message_preview text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_conversations_org_id on public.conversations(organization_id);
create index if not exists idx_conversations_org_status on public.conversations(organization_id, status);
create index if not exists idx_conversations_org_channel on public.conversations(organization_id, channel);
create index if not exists idx_conversations_ext_chat on public.conversations(organization_id, channel, external_chat_id);
create index if not exists idx_conversations_last_msg on public.conversations(organization_id, last_message_at desc);

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 10: messages
-- ==============================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_type public.message_sender_type not null,
  sender_id uuid references public.profiles(id) on delete set null,
  content text not null,
  channel public.channel_type not null,
  external_message_id text,
  tokens_used integer,
  response_time_ms integer,
  rag_chunks_used integer not null default 0,
  tool_calls jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_messages_org_id on public.messages(organization_id);
create index if not exists idx_messages_conv_created on public.messages(conversation_id, created_at asc);

-- ==============================================================================
-- TABLE 11: leads
-- ==============================================================================
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  name text,
  email text,
  phone text,
  interest text,
  budget text,
  status public.lead_status not null default 'new',
  source_channel public.channel_type not null default 'website',
  notes text,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_leads_org_id on public.leads(organization_id);
create index if not exists idx_leads_org_status on public.leads(organization_id, status);

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 12: telegram_connections
-- Bot tokens are encrypted at rest via AES-256-GCM (encrypted_bot_token).
-- Never returned to client API responses.
-- ==============================================================================
create table if not exists public.telegram_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid not null references public.chatbots(id) on delete cascade,
  bot_id text not null,
  bot_username text not null,
  bot_display_name text not null,
  encrypted_bot_token text not null,
  webhook_secret_hash text not null,
  webhook_url text,
  status public.telegram_connection_status not null default 'connected',
  last_error text,
  connected_at timestamptz default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, bot_id)
);

create index if not exists idx_telegram_conn_org_id on public.telegram_connections(organization_id);

drop trigger if exists trg_telegram_conn_updated_at on public.telegram_connections;
create trigger trg_telegram_conn_updated_at
  before update on public.telegram_connections
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 13: telegram_updates (idempotency & deduplication)
-- ==============================================================================
create table if not exists public.telegram_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid not null references public.telegram_connections(id) on delete cascade,
  update_id bigint not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'failed')),
  error_message text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (connection_id, update_id)
);

create index if not exists idx_telegram_updates_org_id on public.telegram_updates(organization_id);

-- ==============================================================================
-- TABLE 14: telegram_message_logs
-- ==============================================================================
create table if not exists public.telegram_message_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid not null references public.telegram_connections(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  direction text not null check (direction in ('inbound', 'outbound')),
  telegram_chat_id text not null,
  telegram_message_id text,
  status text not null default 'sent' check (status in ('received', 'sent', 'failed', 'rate_limited')),
  error_message text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_telegram_msg_logs_org_id on public.telegram_message_logs(organization_id);

-- ==============================================================================
-- TABLE 15: widget_configurations
-- ==============================================================================
create table if not exists public.widget_configurations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid not null unique references public.chatbots(id) on delete cascade,
  enabled boolean not null default true,
  title text not null default 'AI Assistant',
  subtitle text default 'Usually replies instantly',
  welcome_message text not null default 'Hi! How can we help you today?',
  primary_color text not null default '#7c3aed',
  position text not null default 'bottom-right' check (position in ('bottom-right', 'bottom-left')),
  logo_url text,
  allowed_domains text[] not null default array[]::text[],
  placeholder_text text not null default 'Type your message...',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_widget_config_org_id on public.widget_configurations(organization_id);

drop trigger if exists trg_widget_config_updated_at on public.widget_configurations;
create trigger trg_widget_config_updated_at
  before update on public.widget_configurations
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 16: usage_records
-- ==============================================================================
create table if not exists public.usage_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chatbot_id uuid references public.chatbots(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  event_type text not null check (event_type in ('chat_completion', 'embedding', 'rag_retrieval', 'conversation_started', 'telegram_message', 'widget_message')),
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  total_tokens integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_usage_records_org_created on public.usage_records(organization_id, created_at desc);
create index if not exists idx_usage_records_org_type on public.usage_records(organization_id, event_type, created_at desc);

-- ==============================================================================
-- TABLE 17: subscription_plans
-- ==============================================================================
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  price_monthly_idr integer not null default 0,
  price_monthly_usd integer not null default 0,
  max_chatbots integer not null default 1,
  max_documents integer not null default 10,
  max_team_members integer not null default 2,
  max_monthly_conversations integer not null default 500,
  max_monthly_ai_tokens integer not null default 500000,
  max_telegram_connections integer not null default 1,
  allow_widget_customization boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_sub_plans_updated_at on public.subscription_plans;
create trigger trg_sub_plans_updated_at
  before update on public.subscription_plans
  for each row execute function public.handle_updated_at();

-- ==============================================================================
-- TABLE 18: subscriptions
-- ==============================================================================
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  status public.subscription_status not null default 'trialing',
  payment_provider text check (payment_provider in ('midtrans', 'xendit', 'manual')),
  external_subscription_id text,
  current_period_start timestamptz not null default timezone('utc', now()),
  current_period_end timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_subscriptions_org_id on public.subscriptions(organization_id);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.handle_updated_at();

-- Payment webhook idempotency table
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('midtrans', 'xendit')),
  external_event_id text not null,
  organization_id uuid references public.organizations(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default timezone('utc', now()),
  unique (provider, external_event_id)
);

-- ==============================================================================
-- TABLE 19: audit_logs
-- ==============================================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  details jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_logs_org_created on public.audit_logs(organization_id, created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- ==============================================================================
-- SECURITY HELPER FUNCTIONS (SECURITY DEFINER with strict search_path)
-- ==============================================================================
create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = org_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(org_id uuid, allowed_roles public.organization_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = org_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_super_admin = true
  );
$$;

-- Scoped Vector Search Function (ALWAYS requires p_organization_id)
create or replace function public.match_knowledge_chunks(
  p_organization_id uuid,
  p_query_embedding vector(1536),
  p_match_threshold float default 0.55,
  p_match_count int default 6,
  p_chatbot_id uuid default null
)
returns table (
  id uuid,
  document_id uuid,
  document_title text,
  content text,
  similarity float,
  metadata jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    kc.id,
    kc.document_id,
    kd.title as document_title,
    kc.content,
    1 - (kc.embedding <=> p_query_embedding) as similarity,
    kc.metadata
  from public.knowledge_chunks kc
  join public.knowledge_documents kd on kd.id = kc.document_id
  where kc.organization_id = p_organization_id
    and kd.organization_id = p_organization_id
    and kd.status = 'indexed'
    and (p_chatbot_id is null or kd.chatbot_id is null or kd.chatbot_id = p_chatbot_id)
    and kc.embedding is not null
    and 1 - (kc.embedding <=> p_query_embedding) >= p_match_threshold
  order by kc.embedding <=> p_query_embedding
  limit p_match_count;
$$;

-- Restrict direct anon execution of match_knowledge_chunks
revoke all on function public.match_knowledge_chunks(uuid, vector(1536), float, int, uuid) from public;
grant execute on function public.match_knowledge_chunks(uuid, vector(1536), float, int, uuid) to service_role;
grant execute on function public.match_knowledge_chunks(uuid, vector(1536), float, int, uuid) to authenticated;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.chatbots enable row level security;
alter table public.chatbot_settings enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.contacts enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;
alter table public.telegram_connections enable row level security;
alter table public.telegram_updates enable row level security;
alter table public.telegram_message_logs enable row level security;
alter table public.widget_configurations enable row level security;
alter table public.usage_records enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
create policy "Users can view own profile or org teammates" on public.profiles
  for select using (
    id = auth.uid()
    or public.is_super_admin()
    or exists (
      select 1 from public.organization_members om1
      join public.organization_members om2 on om1.organization_id = om2.organization_id
      where om1.user_id = auth.uid() and om2.user_id = profiles.id
    )
  );
create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- organizations
create policy "Members can view their organizations" on public.organizations
  for select using (public.is_org_member(id) or public.is_super_admin());
create policy "Authenticated users can create organizations" on public.organizations
  for insert with check (auth.uid() is not null);
create policy "Owners and admins can update organization" on public.organizations
  for update using (public.has_org_role(id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(id, array['owner', 'admin']::public.organization_role[]));
create policy "Owners can delete organization" on public.organizations
  for delete using (public.has_org_role(id, array['owner']::public.organization_role[]));

-- organization_members
create policy "Members can view org members" on public.organization_members
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage org members" on public.organization_members
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- chatbots
create policy "Members can view org chatbots" on public.chatbots
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage chatbots" on public.chatbots
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- chatbot_settings
create policy "Members can view chatbot settings" on public.chatbot_settings
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage chatbot settings" on public.chatbot_settings
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- knowledge_documents
create policy "Members can view knowledge documents" on public.knowledge_documents
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage knowledge documents" on public.knowledge_documents
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- knowledge_chunks
create policy "Members can view knowledge chunks" on public.knowledge_chunks
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage knowledge chunks" on public.knowledge_chunks
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- contacts
create policy "Members can view org contacts" on public.contacts
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Members can insert and update org contacts" on public.contacts
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- conversations
create policy "Members can view org conversations" on public.conversations
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Members can manage org conversations" on public.conversations
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- messages
create policy "Members can view org messages" on public.messages
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Members can insert org messages" on public.messages
  for insert with check (public.is_org_member(organization_id));

-- leads
create policy "Members can view org leads" on public.leads
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Members can manage org leads" on public.leads
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- telegram_connections (admins/owners manage; service_role handles webhooks)
create policy "Members can view telegram connections" on public.telegram_connections
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage telegram connections" on public.telegram_connections
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- telegram_updates
create policy "Members can view telegram updates" on public.telegram_updates
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

-- telegram_message_logs
create policy "Members can view telegram message logs" on public.telegram_message_logs
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

-- widget_configurations
create policy "Members can view widget configs" on public.widget_configurations
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Owners and admins can manage widget configs" on public.widget_configurations
  for all using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
  with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

-- usage_records
create policy "Members can view org usage" on public.usage_records
  for select using (public.is_org_member(organization_id) or public.is_super_admin());

-- subscription_plans (readable by authenticated users; editable only by super_admin)
create policy "Authenticated users can view active plans" on public.subscription_plans
  for select using (is_active = true or public.is_super_admin());
create policy "Super admins can manage plans" on public.subscription_plans
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- subscriptions
create policy "Members can view org subscription" on public.subscriptions
  for select using (public.is_org_member(organization_id) or public.is_super_admin());
create policy "Super admins can manage subscriptions" on public.subscriptions
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- payment_webhook_events (service_role & super_admin only)
create policy "Super admins can view payment events" on public.payment_webhook_events
  for select using (public.is_super_admin());

-- audit_logs
create policy "Members can view org audit logs" on public.audit_logs
  for select using (
    (organization_id is not null and public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
    or public.is_super_admin()
  );

-- Grant schema and table privileges to Supabase API roles (RLS still enforces strict row-level isolation)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ==============================================================================
-- SUPABASE STORAGE: Private bucket for knowledge documents
-- Path convention: {organization_id}/{document_id}/{filename}
-- ==============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'knowledge-documents',
  'knowledge-documents',
  false,
  10485760, -- 10 MB
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/csv',
    'text/markdown'
  ]
)
on conflict (id) do nothing;

create policy "Org members can read own knowledge files"
  on storage.objects for select
  using (
    bucket_id = 'knowledge-documents'
    and public.is_org_member((storage.foldername(name))[1]::uuid)
  );

create policy "Org admins can upload knowledge files"
  on storage.objects for insert
  with check (
    bucket_id = 'knowledge-documents'
    and public.has_org_role((storage.foldername(name))[1]::uuid, array['owner', 'admin']::public.organization_role[])
  );

create policy "Org admins can delete knowledge files"
  on storage.objects for delete
  using (
    bucket_id = 'knowledge-documents'
    and public.has_org_role((storage.foldername(name))[1]::uuid, array['owner', 'admin']::public.organization_role[])
  );
