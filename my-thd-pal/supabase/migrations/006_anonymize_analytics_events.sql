-- =============================================================================
-- THD StudyRoom — Strictly Anonymous Product Analytics (Zero user_id / Zero PII)
-- =============================================================================

update public.analytics_events
set user_id = null
where user_id is not null;

alter table public.analytics_events
  add constraint analytics_events_anonymous_only check (user_id is null);

alter policy "THD users can log own analytics events"
  on public.analytics_events
  with check (
    (select public.is_authenticated_thd_user())
    and user_id is null
  );
