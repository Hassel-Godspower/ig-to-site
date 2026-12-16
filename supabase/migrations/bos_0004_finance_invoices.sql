-- Minimal Finance invoices (enterprise module). Platform-only.

create table if not exists public.bos_finance_invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  number text not null,
  customer_name text not null,
  customer_email text,
  currency text not null default 'NGN',
  subtotal numeric(14, 2) not null default 0,
  tax numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  amount_paid numeric(14, 2) not null default 0,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'partial', 'paid', 'void', 'overdue')),
  due_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, number)
);

create index if not exists bos_finance_invoices_tenant_idx
  on public.bos_finance_invoices (tenant_id, created_at desc);

comment on table public.bos_finance_invoices is
  'Enterprise Finance module invoices. Not part of public site download.';
