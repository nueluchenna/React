-- Run this once in Supabase -> SQL Editor -> New Query -> Run
-- Creates user_flashcards and user_lectures with strict Row Level Security (each user only sees their own data)

create table if not exists public.user_flashcards (
  user_id uuid not null references auth.users(id) on delete cascade,
  sync_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, sync_id)
);

create table if not exists public.user_lectures (
  user_id uuid not null references auth.users(id) on delete cascade,
  sync_id text not null,
  title text not null default 'Lecture Notes',
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, sync_id)
);

alter table public.user_flashcards enable row level security;
alter table public.user_lectures enable row level security;

create policy "Users manage own flashcards"
  on public.user_flashcards
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own lectures"
  on public.user_lectures
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Publicly shareable lecture links (preview for guests, full note unlocked on sign-in)
create table if not exists public.shared_lectures (
  share_id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default 'A klar student',
  title text not null default 'Shared Lecture Notes',
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.shared_lectures enable row level security;

create policy "Anyone can view shared lectures"
  on public.shared_lectures
  for select
  using (true);

create policy "Owners manage own shared lectures"
  on public.shared_lectures
  for insert
  with check (auth.uid() = owner_id);

create policy "Owners update own shared lectures"
  on public.shared_lectures
  for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners delete own shared lectures"
  on public.shared_lectures
  for delete
  using (auth.uid() = owner_id);

-- Required when "Grant API access to new tables automatically" is unchecked in Supabase
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.user_flashcards to authenticated;
grant select, insert, update, delete on table public.user_lectures to authenticated;
grant select on table public.shared_lectures to anon, authenticated;
grant insert, update, delete on table public.shared_lectures to authenticated;

notify pgrst, 'reload schema';
