-- PollSentry: anonymous reports and private withdraw codes

alter table public.reports
  add column if not exists is_anonymous boolean not null default false,
  -- SHA-256 of the code. The code itself is shown once to the reporter and never stored.
  add column if not exists withdraw_code_hash text null;

create index if not exists ix_reports_withdraw_code_hash
  on public.reports (withdraw_code_hash);

-- 'withdrawn' is new. 'rejection_pending_review' was missing since 0001, so rejecting
-- a report would have failed on Supabase.
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (
  status in (
    'reported',
    'confirmed',
    'alerted',
    'rejection_pending_review',
    'rejected',
    'withdrawn'
  )
);

alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (
  action in (
    'REPORT_CREATED',
    'REPORT_CONFIRMED',
    'REPORT_REJECTED',
    'REPORT_WITHDRAWN',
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
