-- =============================================================================
-- THD StudyRoom — Session Heartbeat (`last_seen_at`) to Prevent Unclosed-Tab Ghost Hours
-- =============================================================================

alter table public.room_sessions
  add column if not exists last_seen_at timestamptz;

update public.room_sessions
set last_seen_at = coalesce(left_at, joined_at)
where last_seen_at is null;

alter table public.room_sessions
  alter column last_seen_at set default now(),
  alter column last_seen_at set not null;

update public.room_sessions
set last_seen_at = now()
where left_at is null
  and joined_at >= now() - interval '60 minutes';

update public.room_sessions
set
  left_at = joined_at + interval '2 minutes',
  last_seen_at = joined_at + interval '2 minutes'
where left_at is null
  and joined_at < now() - interval '90 minutes';
