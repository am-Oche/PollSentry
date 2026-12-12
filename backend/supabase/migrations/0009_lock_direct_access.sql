-- PollSentry: only our backend may touch report data.
-- The app never talks to Supabase directly. The backend connects as the postgres
-- role (tables) and service_role (storage), and neither is changed here. Without
-- this file, anyone holding the project's anon key could skip the backend's rules.

begin;

-- 1. Remove the rules that allowed direct reads and inserts
drop policy if exists reports_insert_own on public.reports;
drop policy if exists reports_read_authenticated on public.reports;
drop policy if exists confirmations_observer_insert on public.confirmations;
drop policy if exists confirmations_read_authenticated on public.confirmations;
drop policy if exists notice_checks_read_authenticated on public.notice_checks;
drop policy if exists alerts_public_read on public.alerts;
drop policy if exists all_clears_public_read on public.all_clears;
drop policy if exists audit_log_admin_read on public.audit_log;
drop policy if exists report_media_read_authenticated on public.report_media;
drop policy if exists observer_checkins_own_read on public.observer_checkins;
drop policy if exists observer_checkins_admin_read on public.observer_checkins;
drop policy if exists report_witnesses_own_read on public.report_witnesses;

-- 2. Remove the table permissions too, so a later policy cannot reopen them by mistake
revoke all on table
  public.reports,
  public.confirmations,
  public.notice_checks,
  public.alerts,
  public.all_clears,
  public.audit_log,
  public.report_media,
  public.rejection_reviews,
  public.observer_checkins,
  public.report_witnesses
from anon, authenticated;

commit;

-- 3. Uploads to the photos, videos and voice buckets go through the backend only
drop policy if exists "Authenticated upload to photos bucket" on storage.objects;
drop policy if exists "Authenticated upload to videos bucket" on storage.objects;
drop policy if exists "Authenticated upload to voice bucket" on storage.objects;
