-- =============================================================================
-- Add Pomodoro 25/5 study room (25-minute focus / 5-minute break)
-- =============================================================================

insert into public.rooms (slug, name, description, mode, cycle_anchor_at, focus_minutes, break_minutes)
values (
  'pomodoro-25-5',
  'Pomodoro 25/5',
  'Classic 25-minute focus sprints followed by 5-minute breaks with optional chat.',
  'pomodoro',
  date_trunc('hour', now()),
  25,
  5
)
on conflict (slug) do nothing;
