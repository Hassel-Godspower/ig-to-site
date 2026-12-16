-- Finance depth (lines, payments, allocations) + CRM Pro (activities)
-- Platform-only. Requires bos_0004_finance_invoices + core CRM tables.

-- ─── Invoice line items ─────────────────────────────────────────────────────
create table if not exists public.bos_finance_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  invoice_id uuid not null references public.bos_finance_invoices (id) on delete cascade,
  description text not null,
  quantity numeric(14, 4) not null default 1,
  unit_price numeric(14, 2) not null default 0,
  line_total numeric(14, 2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists bos_fin_lines_invoice_idx
  on public.bos_finance_invoice_lines (invoice_id, sort_order);

-- ─── Payments ───────────────────────────────────────────────────────────────
create table if not exists public.bos_finance_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  customer_name text not null default '',
  customer_email text,
  currency text not null default 'NGN',
  amount numeric(14, 2) not null check (amount > 0),
  method text not null default 'other'
    check (method in ('cash', 'transfer', 'card', 'paystack', 'stripe', 'other')),
  reference text,
  notes text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists bos_fin_payments_tenant_idx
  on public.bos_finance_payments (tenant_id, paid_at desc);

-- ─── Payment ↔ invoice allocations ──────────────────────────────────────────
create table if not exists public.bos_finance_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  payment_id uuid not null references public.bos_finance_payments (id) on delete cascade,
  invoice_id uuid not null references public.bos_finance_invoices (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists bos_fin_alloc_payment_idx
  on public.bos_finance_payment_allocations (payment_id);
create index if not exists bos_fin_alloc_invoice_idx
  on public.bos_finance_payment_allocations (invoice_id);

-- ─── CRM Pro: activities on leads/contacts ──────────────────────────────────
create table if not exists public.bos_crm_activities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  lead_id uuid references public.bos_leads (id) on delete cascade,
  contact_id uuid references public.bos_contacts (id) on delete set null,
  kind text not null default 'note'
    check (kind in ('note', 'call', 'email', 'meeting', 'whatsapp', 'task', 'other')),
  subject text not null default '',
  body text,
  occurred_at timestamptz not null default now(),
  created_by_email text,
  created_at timestamptz not null default now()
);

create index if not exists bos_crm_act_lead_idx
  on public.bos_crm_activities (tenant_id, lead_id, occurred_at desc);
create index if not exists bos_crm_act_contact_idx
  on public.bos_crm_activities (tenant_id, contact_id, occurred_at desc);

comment on table public.bos_finance_invoice_lines is 'Enterprise Finance — invoice lines';
comment on table public.bos_finance_payments is 'Enterprise Finance — customer payments';
comment on table public.bos_crm_activities is 'CRM Pro — lead/contact activity timeline';
