-- =============================================================================
-- THD StudyRoom — Privacy-Safe First-Party Product Analytics & Admin Reports RLS
-- =============================================================================

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (
    event_name in (
      'landing_view',
      'invite_preview_view',
      'login_view',
      'otp_requested',
      'otp_verified',
      'onboarding_completed',
      'room_joined',
      'breakout_switched',
      'invite_clicked',
      'goal_completed',
      'pip_opened',
      'screen_share_started',
      'camera_enabled',
      'blur_enabled',
      'chat_message_sent',
      'pomodoro_reset_voted'
    )
  ),
  user_id uuid references public.profiles (id) on delete set null,
  room_slug text check (room_slug is null or char_length(room_slug) <= 64),
  source text check (
    source is null
    or source in ('direct', 'invite', 'linkedin', 'instagram', 'whatsapp', 'google', 'other')
  ),
  device_type text check (
    device_type is null
    or device_type in ('desktop', 'mobile', 'tablet')
  ),
  meta jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 1024),
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_created_at
  on public.analytics_events (created_at desc);

create index if not exists idx_analytics_events_name_created
  on public.analytics_events (event_name, created_at desc);

create index if not exists idx_analytics_events_user_id
  on public.analytics_events (user_id)
  where user_id is not null;

alter table public.analytics_events enable row level security;

revoke all on table public.analytics_events from public, anon, authenticated;
grant insert on table public.analytics_events to anon, authenticated;
grant select on table public.analytics_events to authenticated;
grant usage on sequence public.analytics_events_id_seq to anon, authenticated;

drop policy if exists "Anon visitors can log public funnel views" on public.analytics_events;
create policy "Anon visitors can log public funnel views"
  on public.analytics_events
  for insert
  to anon
  with check (
    user_id is null
    and event_name in ('landing_view', 'invite_preview_view', 'login_view', 'otp_requested')
  );

drop policy if exists "THD users can log own analytics events" on public.analytics_events;
create policy "THD users can log own analytics events"
  on public.analytics_events
  for insert
  to authenticated
  with check (
    (select public.is_authenticated_thd_user())
    and (user_id is null or user_id = (select auth.uid()))
  );

drop policy if exists "Admin can view analytics events" on public.analytics_events;
create policy "Admin can view analytics events"
  on public.analytics_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.email = 'uchenna.thankgod-ojali@stud.th-deg.de'
    )
  );

drop policy if exists "Admin can view all reports" on public.reports;
create policy "Admin can view all reports"
  on public.reports
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.email = 'uchenna.thankgod-ojali@stud.th-deg.de'
    )
  );

-- Harden pre-existing trigger & helper functions per Supabase security linter
revoke execute on function public.enforce_thd_email_on_auth_user() from public, anon, authenticated;
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

alter function public.is_thd_email(text) set search_path = public;
alter function public.is_authenticated_thd_user() set search_path = public;
alter function public.set_updated_at() set search_path = public;
