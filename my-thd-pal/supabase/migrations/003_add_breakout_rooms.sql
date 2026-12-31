-- =============================================================================
-- Add Breakout / Discussion Rooms (open mic & always-on chat for group study)
-- =============================================================================

alter table public.rooms
  drop constraint if exists rooms_mode_check;

alter table public.rooms
  add constraint rooms_mode_check
  check (mode in ('silent', 'pomodoro', 'discussion'));

alter table public.rooms
  drop constraint if exists rooms_focus_minutes_check;

alter table public.rooms
  add constraint rooms_focus_minutes_check
  check (focus_minutes >= 0);

insert into public.rooms (slug, name, description, mode, cycle_anchor_at, focus_minutes, break_minutes)
values
  (
    'breakout-1',
    'Breakout Room 1',
    'Open mic & chat for explaining concepts, debugging code, or quizzing each other.',
    'discussion',
    date_trunc('hour', now()),
    0,
    0
  ),
  (
    'breakout-2',
    'Breakout Room 2',
    'Second open-mic study room for group exercises, past-exam review, or project prep.',
    'discussion',
    date_trunc('hour', now()),
    0,
    0
  )
on conflict (slug) do nothing;
