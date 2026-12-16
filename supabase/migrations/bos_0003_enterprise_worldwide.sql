-- gòke Business OS — Enterprise entitlements (worldwide) + Finance starter

create table if not exists public.bos_enterprise_entitlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  module_key text not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'active', 'expired', 'cancelled')),
  price_usd_cents integer not null default 0,
  currency text not null default 'USD',
  amount_minor integer not null default 0,
  activated_at timestamptz,
  expires_at timestamptz,
  payment_ref text,
  payment_provider text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, module_key)
);

create index if not exists bos_entitlements_tenant_idx
  on public.bos_enterprise_entitlements (tenant_id);
create index if not exists bos_entitlements_payref_idx
  on public.bos_enterprise_entitlements (payment_ref);

-- Upgrade path if v1 table already exists with price_ngn only
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'bos_enterprise_entitlements'
      and column_name = 'price_ngn'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'bos_enterprise_entitlements'
      and column_name = 'price_usd_cents'
  ) then
    alter table public.bos_enterprise_entitlements
      add column if not exists price_usd_cents integer not null default 0;
    alter table public.bos_enterprise_entitlements
      add column if not exists currency text not null default 'USD';
    alter table public.bos_enterprise_entitlements
      add column if not exists amount_minor integer not null default 0;
    alter table public.bos_enterprise_entitlements
      add column if not exists payment_provider text;
  end if;
end $$;

-- Finance invoices (enterprise module)
create table if not exists public.bos_finance_invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  number text not null,
  customer_name text,
  customer_email text,
  currency text not null default 'USD',
  subtotal numeric(14, 2) not null default 0,
  tax numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'paid', 'void', 'overdue')),
  due_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bos_finance_invoices_tenant_idx
  on public.bos_finance_invoices (tenant_id);

comment on table public.bos_enterprise_entitlements is
  'Worldwide paid enterprise modules per Business OS tenant. Not in site ZIP.';
comment on table public.bos_finance_invoices is
  'Gated Finance module invoices — platform only.';
