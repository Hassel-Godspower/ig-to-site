-- Customer Support tickets (enterprise module). Platform-only.

create table if not exists public.bos_support_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  number text not null,
  subject text not null,
  description text,
  status text not null default 'open'
    check (status in ('open', 'pending', 'in_progress', 'resolved', 'closed')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high', 'urgent')),
  requester_name text,
  requester_email text,
  requester_phone text,
  contact_id uuid references public.bos_contacts (id) on delete set null,
  lead_id uuid references public.bos_leads (id) on delete set null,
  assignee_email text,
  tags text[] not null default '{}',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, number)
);

create index if not exists bos_support_tickets_tenant_status_idx
  on public.bos_support_tickets (tenant_id, status, updated_at desc);

create table if not exists public.bos_support_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.business_tenants (id) on delete cascade,
  ticket_id uuid not null references public.bos_support_tickets (id) on delete cascade,
  author_type text not null default 'agent'
    check (author_type in ('agent', 'customer', 'system')),
  author_email text,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists bos_support_messages_ticket_idx
  on public.bos_support_messages (ticket_id, created_at asc);

comment on table public.bos_support_tickets is
  'Enterprise Support module tickets. Not part of public site download.';
