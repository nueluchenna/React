-- =============================================================================
-- THD StudyRoom — Initial Schema, Auth Domain Gate & Strict RLS Policies
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Domain Validation Helpers (@stud.th-deg.de only)
-- -----------------------------------------------------------------------------

create or replace function public.is_thd_email(email_input text)
returns boolean
language sql
immutable
as $$
  select email_input is not null
     and lower(trim(email_input)) ~ '^[^@\s]+@stud\.th-deg\.de$';
$$;

create or replace function public.is_authenticated_thd_user()
returns boolean
language sql
stable
as $$
  select auth.uid() is not null
     and public.is_thd_email(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique check (public.is_thd_email(email)),
  display_name text check (
    display_name is null
    or (char_length(trim(display_name)) >= 2 and char_length(display_name) <= 40)
  ),
  degree_program text check (
    degree_program is null or char_length(degree_program) <= 24
  ),
  default_camera_on boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Fixed study rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  mode text not null check (mode in ('silent', 'pomodoro')),
  cycle_anchor_at timestamptz not null default date_trunc('hour', now()),
  focus_minutes integer not null default 50 check (focus_minutes > 0),
  break_minutes integer not null default 10 check (break_minutes >= 0),
  created_at timestamptz not null default now()
);

-- Active & historical study room sessions (micro-goals + live presence)
create table if not exists public.room_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  current_goal text not null default '' check (char_length(current_goal) <= 140),
  goal_completed boolean not null default false,
  course_tag text check (course_tag is null or char_length(course_tag) <= 40),
  joined_at timestamptz not null default now(),
  left_at timestamptz
);

create index if not exists idx_room_sessions_active_room
  on public.room_sessions (room_id)
  where left_at is null;

create index if not exists idx_room_sessions_active_user
  on public.room_sessions (user_id)
  where left_at is null;

-- Safety & moderation reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  reason text not null check (
    char_length(trim(reason)) >= 3 and char_length(reason) <= 500
  ),
  created_at timestamptz not null default now(),
  constraint reports_no_self_report check (reporter_id <> reported_user_id)
);

create index if not exists idx_reports_room_created
  on public.reports (room_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 3. Triggers (Auth @stud.th-deg.de Enforcement, Profile Provisioning, Timestamps)
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Reject non-@stud.th-deg.de signups at the database Auth layer
create or replace function public.enforce_thd_email_on_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_thd_email(new.email) then
    raise exception 'Only @stud.th-deg.de email addresses are permitted to register.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_thd_email on auth.users;
create trigger trg_enforce_thd_email
  before insert or update of email on auth.users
  for each row
  execute function public.enforce_thd_email_on_auth_user();

-- Auto-create a profile stub when a verified THD user signs up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(trim(new.email)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_handle_new_auth_user on auth.users;
create trigger trg_handle_new_auth_user
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 4. Row Level Security (RLS)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_sessions enable row level security;
alter table public.reports enable row level security;

-- profiles policies
drop policy if exists "THD users can view profiles" on public.profiles;
create policy "THD users can view profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_authenticated_thd_user());

drop policy if exists "THD users can insert own profile" on public.profiles;
create policy "THD users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check (
    public.is_authenticated_thd_user()
    and id = auth.uid()
    and lower(trim(email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

drop policy if exists "THD users can update own profile" on public.profiles;
create policy "THD users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (
    public.is_authenticated_thd_user()
    and id = auth.uid()
  )
  with check (
    public.is_authenticated_thd_user()
    and id = auth.uid()
    and lower(trim(email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

-- rooms policies (read-only for authenticated THD students)
drop policy if exists "THD users can view rooms" on public.rooms;
create policy "THD users can view rooms"
  on public.rooms
  for select
  to authenticated
  using (public.is_authenticated_thd_user());

-- room_sessions policies
drop policy if exists "THD users can view room sessions" on public.room_sessions;
create policy "THD users can view room sessions"
  on public.room_sessions
  for select
  to authenticated
  using (public.is_authenticated_thd_user());

drop policy if exists "THD users can create own room sessions" on public.room_sessions;
create policy "THD users can create own room sessions"
  on public.room_sessions
  for insert
  to authenticated
  with check (
    public.is_authenticated_thd_user()
    and user_id = auth.uid()
  );

drop policy if exists "THD users can update own room sessions" on public.room_sessions;
create policy "THD users can update own room sessions"
  on public.room_sessions
  for update
  to authenticated
  using (
    public.is_authenticated_thd_user()
    and user_id = auth.uid()
  )
  with check (
    public.is_authenticated_thd_user()
    and user_id = auth.uid()
  );

drop policy if exists "THD users can delete own room sessions" on public.room_sessions;
create policy "THD users can delete own room sessions"
  on public.room_sessions
  for delete
  to authenticated
  using (
    public.is_authenticated_thd_user()
    and user_id = auth.uid()
  );

-- reports policies (insert own reports, read only own submitted reports)
drop policy if exists "THD users can create reports" on public.reports;
create policy "THD users can create reports"
  on public.reports
  for insert
  to authenticated
  with check (
    public.is_authenticated_thd_user()
    and reporter_id = auth.uid()
    and reported_user_id <> auth.uid()
  );

drop policy if exists "THD users can view own submitted reports" on public.reports;
create policy "THD users can view own submitted reports"
  on public.reports
  for select
  to authenticated
  using (
    public.is_authenticated_thd_user()
    and reporter_id = auth.uid()
  );

-- -----------------------------------------------------------------------------
-- 5. Seed Fixed Rooms (2 rooms to keep study groups dense & active)
-- -----------------------------------------------------------------------------

insert into public.rooms (slug, name, description, mode, cycle_anchor_at, focus_minutes, break_minutes)
values
  (
    'silent-library',
    'Silent Library',
    'Continuous quiet deep work. Microphones stay locked so everyone can stay in flow.',
    'silent',
    date_trunc('hour', now()),
    60,
    0
  ),
  (
    'pomodoro-50-10',
    'Pomodoro 50/10',
    'Synchronized 50-minute focus blocks followed by 10-minute breaks with optional chat.',
    'pomodoro',
    date_trunc('hour', now()),
    50,
    10
  )
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- 6. Supabase Realtime Publication
-- -----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_sessions'
  ) then
    alter publication supabase_realtime add table public.room_sessions;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end
$$;
