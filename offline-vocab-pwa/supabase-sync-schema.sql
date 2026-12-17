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
