-- WG-Kompass Supabase Schema (Iteration 2 — Free Tier Compatible)
-- Run in: Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.wgs (
  id bigint generated always as identity primary key,
  name text not null,
  city text not null,
  district text not null default 'Zentrum',
  invite_code text not null unique,
  is_public boolean not null default false,
  pin_code text,
  members jsonb not null default '[]'::jsonb,
  flat_info jsonb not null default '{}'::jsonb,
  chore_rotation jsonb not null default '{}'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- Safe migrations if upgrading from Iteration 1:
alter table public.wgs add column if not exists is_public boolean not null default false;
alter table public.wgs add column if not exists pin_code text;
alter table public.wgs add column if not exists flat_info jsonb not null default '{}'::jsonb;
alter table public.wgs add column if not exists chore_rotation jsonb not null default '{}'::jsonb;

create table if not exists public.rules (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  title text not null,
  details text,
  category text not null check (category in ('kitchen', 'bathroom', 'trash', 'living', 'quiet', 'general')),
  frequency text not null check (frequency in ('daily', 'weekly', 'as_needed')),
  priority text not null check (priority in ('high', 'normal')),
  completed boolean not null default false,
  source_file text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- WG Pulse tables
create table if not exists public.pulse_timers (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  resource text not null check (resource in ('washer', 'dryer', 'bathroom')),
  started_by text not null,
  ends_at timestamptz not null,
  note text,
  updated_at timestamptz not null default now(),
  unique (wg_id, resource)
);

create table if not exists public.restock_items (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  name text not null,
  status text not null check (status in ('needed', 'claimed', 'stocked')),
  claimed_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.pulse_nudges (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  text_de text not null,
  text_en text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_issues (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  title text not null,
  status text not null check (status in ('open', 'reported', 'fixed')),
  reported_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.borrow_share_items (
  id bigint generated always as identity primary key,
  wg_id bigint not null references public.wgs(id) on delete cascade,
  kind text not null check (kind in ('borrow', 'free')),
  text text not null,
  author text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rules_wg_id on public.rules(wg_id);
create index if not exists idx_wgs_invite_code on public.wgs(invite_code);
create index if not exists idx_pulse_timers_wg_id on public.pulse_timers(wg_id);
create index if not exists idx_restock_items_wg_id on public.restock_items(wg_id);
create index if not exists idx_pulse_nudges_wg_id on public.pulse_nudges(wg_id);
create index if not exists idx_maintenance_wg_id on public.maintenance_issues(wg_id);
create index if not exists idx_borrow_share_wg_id on public.borrow_share_items(wg_id);

-- Keep updated_at fresh on rules
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_rules_updated_at on public.rules;
create trigger trg_rules_updated_at
before update on public.rules
for each row execute function public.set_updated_at();

-- Enable Row Level Security (RLS)
alter table public.wgs enable row level security;
alter table public.rules enable row level security;
alter table public.pulse_timers enable row level security;
alter table public.restock_items enable row level security;
alter table public.pulse_nudges enable row level security;
alter table public.maintenance_issues enable row level security;
alter table public.borrow_share_items enable row level security;

-- MVP Policies (zero-friction invite-link + optional flat PIN collaboration)
-- Tighten with Supabase Auth + wg_members table before Phase 2 Shared Expenses.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'wgs', 'rules', 'pulse_timers', 'restock_items',
    'pulse_nudges', 'maintenance_issues', 'borrow_share_items'
  ]
  loop
    execute format('drop policy if exists "%s_all" on public.%I', tbl, tbl);
    execute format('create policy "%s_all" on public.%I for all using (true) with check (true)', tbl, tbl);
  end loop;
end $$;

-- Enable Realtime on all collaborative tables
alter publication supabase_realtime add table public.wgs;
alter publication supabase_realtime add table public.rules;
alter publication supabase_realtime add table public.pulse_timers;
alter publication supabase_realtime add table public.restock_items;
alter publication supabase_realtime add table public.pulse_nudges;
alter publication supabase_realtime add table public.maintenance_issues;
alter publication supabase_realtime add table public.borrow_share_items;
