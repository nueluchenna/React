-- =============================================================================
-- THD StudyRoom — Optional Streak Badge Visibility Preference
-- =============================================================================

alter table public.profiles
  add column if not exists show_streak_badge boolean not null default true;

create index if not exists idx_room_sessions_user_joined
  on public.room_sessions (user_id, joined_at desc);
