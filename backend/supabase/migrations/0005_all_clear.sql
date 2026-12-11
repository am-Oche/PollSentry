-- PollSentry All-Clear — calm resolution messages + audit_log action expansion

create table if not exists public.all_clears (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.reports(id) on delete cascade,
  sent_by_observer_id uuid not null references public.users(id),
  pidgin_text text not null,
  hausa_text text not null,
  yoruba_text text not null,
  igbo_text text not null,
  english_text text not null,
  audit_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists ix_all_clears_report_id on public.all_clears (report_id);
create index if not exists ix_all_clears_sent_by_observer_id on public.all_clears (sent_by_observer_id);

alter table public.all_clears enable row level security;

create policy all_clears_public_read on public.all_clears
  for select to anon, authenticated using (true);

alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (
  action in (
    'REPORT_CREATED',
    'REPORT_CONFIRMED',
    'REPORT_REJECTED',
    'REJECTION_REVIEWED',
    'SECOND_REVIEW_UPDATED',
    'SUSPECT_UNBLURRED',
    'NOTICE_CHECKED',
    'ALERT_SENT',
    'ALL_CLEAR_SENT',
    'EVIDENCE_EXPORTED'
  )
);
