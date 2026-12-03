-- gòke Business OS — adapted for existing platform
-- Auth model: owner_email + dashboard HMAC tokens (service-role APIs).
-- goke_site_id = jobs.id
-- Safe to run on a project that already has `jobs`, site_sessions, etc.

create extension if not exists pgcrypto;

-- ─── Tenants (1:1 with a generated site / job) ─────────────────────────────
create table if not exists public.business_tenants (
  id uuid primary key default gen_random_uuid(),
  goke_site_id text unique,
  name text not null,
  industry text not null default 'general'
    check (industry in (
      'commerce','real_estate','hospitality','clinic','restaurant',
      'professional','general','wellness','creative'
    )),
  owner_email text,
  domain text,
  currency text not null default 'NGN',
  timezone text not null default 'Africa/Lagos',
  modules text[] not null default '{}',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists business_tenants_owner_email
  on public.business_tenants (lower(owner_email));

-- ─── Members (email-first; optional auth.users link later) ─────────────────
create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  user_id uuid null,
  member_email text not null,
  role text not null
    check (role in ('owner','admin','manager','sales','editor','support','analyst')),
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (tenant_id, member_email)
);

create index if not exists business_members_email
  on public.business_members (lower(member_email));

-- ─── CRM: contacts ─────────────────────────────────────────────────────────
create table if not exists public.bos_contacts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  email text,
  phone text,
  company text,
  source text,
  lifecycle_stage text not null default 'lead',
  tags text[] not null default '{}',
  custom_fields jsonb not null default '{}'::jsonb,
  consent jsonb not null default '{}'::jsonb,
  last_activity_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists bos_contacts_tenant_email_unique
  on public.bos_contacts (tenant_id, lower(email))
  where email is not null;

create index if not exists bos_contacts_tenant_created
  on public.bos_contacts (tenant_id, created_at desc);

-- ─── CRM: leads ────────────────────────────────────────────────────────────
create table if not exists public.bos_leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  contact_id uuid references public.bos_contacts(id) on delete set null,
  title text not null,
  stage text not null default 'new'
    check (stage in ('new','qualified','proposal','negotiation','won','lost')),
  source text,
  value numeric(14,2) not null default 0,
  currency text not null default 'NGN',
  owner_email text,
  probability integer not null default 0 check (probability between 0 and 100),
  expected_close_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bos_leads_tenant_stage
  on public.bos_leads (tenant_id, stage, created_at desc);

-- ─── Tasks ─────────────────────────────────────────────────────────────────
create table if not exists public.bos_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'open'
    check (status in ('open','in_progress','done','cancelled')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  due_at timestamptz,
  assignee_email text,
  related_contact_id uuid references public.bos_contacts(id) on delete set null,
  related_lead_id uuid references public.bos_leads(id) on delete set null,
  created_by_email text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bos_tasks_tenant_status
  on public.bos_tasks (tenant_id, status, due_at);

-- ─── Domain events (automation foundation) ─────────────────────────────────
create table if not exists public.bos_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  event_name text not null,
  source text not null default 'goke',
  idempotency_key text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key)
);

create index if not exists bos_events_tenant_created
  on public.bos_events (tenant_id, created_at desc);

create table if not exists public.bos_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  event_id uuid not null references public.bos_events(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','processing','done','failed')),
  attempts int not null default 0,
  available_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);

create index if not exists bos_outbox_poll
  on public.bos_outbox (status, available_at)
  where status in ('pending','failed');

-- ─── RLS (defense in depth; APIs use service role + app checks) ─────────────
alter table public.business_tenants enable row level security;
alter table public.business_members enable row level security;
alter table public.bos_contacts enable row level security;
alter table public.bos_leads enable row level security;
alter table public.bos_tasks enable row level security;
alter table public.bos_events enable row level security;
alter table public.bos_outbox enable row level security;

-- No broad anon policies. Service role bypasses RLS.
-- Future authenticated policies can be added when Supabase Auth is adopted.
