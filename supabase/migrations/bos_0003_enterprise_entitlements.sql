-- gòke Business OS — Enterprise feature entitlements
-- Platform-only. Never shipped inside generated site zips / GitHub publish.

create table if not exists public.bos_enterprise_entitlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  module_key text not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'active', 'expired', 'cancelled')),
  price_ngn numeric(12, 2) not null default 0,
  activated_at timestamptz,
  expires_at timestamptz,
  payment_ref text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, module_key)
);

create index if not exists bos_entitlements_tenant_idx
  on public.bos_enterprise_entitlements (tenant_id);

create index if not exists bos_entitlements_status_idx
  on public.bos_enterprise_entitlements (tenant_id, status);

comment on table public.bos_enterprise_entitlements is
  'Paid UNIFY-style enterprise modules activated per Business OS tenant. Not part of public site download.';
