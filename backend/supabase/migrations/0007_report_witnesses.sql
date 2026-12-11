-- PollSentry "I saw it too" — report_witnesses count-only evidence table (no public PII)

create table if not exists public.report_witnesses (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references public.users(id),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint uq_witness_report_user unique (report_id, user_id)
);

create index if not exists ix_report_witnesses_report_id
  on public.report_witnesses (report_id);
create index if not exists ix_report_witnesses_user_id
  on public.report_witnesses (user_id);
create index if not exists ix_report_witnesses_is_demo
  on public.report_witnesses (is_demo);

alter table public.report_witnesses enable row level security;

create policy report_witnesses_own_read on public.report_witnesses
  for select to authenticated
  using (user_id = (select auth.uid()));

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
    'WITNESS_ADDED',
    'WITNESS_REMOVED',
    'OBSERVER_CHECKED_IN',
    'OBSERVER_CHECKED_OUT',
    'EVIDENCE_EXPORTED'
  )
);
