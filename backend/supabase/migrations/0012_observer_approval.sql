-- PollSentry: the team approves observers. Run this BEFORE deploying the new backend:
-- without it, approving an observer fails on Supabase.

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
    'EVIDENCE_EXPORTED',
    'OBSERVER_APPROVED',
    'OBSERVER_DECLINED'
  )
);
