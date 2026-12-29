-- PollSentry: duplicate-to-confirm link, offline idempotency, ageing recheck, and correction states.

alter table public.reports
  add column if not exists matched_report_id uuid null references public.reports(id) on delete set null,
  add column if not exists recheck_status text not null default 'none'
    check (recheck_status in ('none', 'still_active', 'could_not_verify', 'resolved')),
  add column if not exists recheck_count integer not null default 0,
  add column if not exists last_rechecked_at timestamptz null,
  add column if not exists correction_status text not null default 'none'
    check (correction_status in ('none', 'corrected')),
  add column if not exists correction_count integer not null default 0,
  add column if not exists last_corrected_at timestamptz null,
  add column if not exists last_correction_reason text null;

create index if not exists ix_reports_matched_report_id
  on public.reports (matched_report_id);

create table if not exists public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  actor_id uuid not null references public.users(id),
  idempotency_key text not null,
  request_hash text not null,
  response_status integer not null,
  response_body jsonb not null default '{}'::jsonb,
  resource_id uuid null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint uq_idempotency_scope_actor_key unique (scope, actor_id, idempotency_key)
);

create index if not exists ix_idempotency_keys_scope on public.idempotency_keys (scope);
create index if not exists ix_idempotency_keys_actor_id on public.idempotency_keys (actor_id);
create index if not exists ix_idempotency_keys_idempotency_key on public.idempotency_keys (idempotency_key);
create index if not exists ix_idempotency_keys_resource_id on public.idempotency_keys (resource_id);
create index if not exists ix_idempotency_keys_is_demo on public.idempotency_keys (is_demo);
create index if not exists ix_idempotency_keys_created_at on public.idempotency_keys (created_at);

create table if not exists public.report_rechecks (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  observer_id uuid not null references public.users(id),
  outcome text not null check (outcome in ('still_active', 'could_not_verify', 'resolved')),
  note text null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ix_report_rechecks_report_id on public.report_rechecks (report_id);
create index if not exists ix_report_rechecks_observer_id on public.report_rechecks (observer_id);
create index if not exists ix_report_rechecks_is_demo on public.report_rechecks (is_demo);
create index if not exists ix_report_rechecks_created_at on public.report_rechecks (created_at);

create table if not exists public.report_corrections (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  corrected_by_id uuid not null references public.users(id),
  previous_category text not null,
  new_category text not null,
  previous_severity text not null,
  new_severity text not null,
  previous_polling_unit_code text not null,
  new_polling_unit_code text not null,
  previous_what_happened text null,
  new_what_happened text null,
  reason text not null,
  audit_hash text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ix_report_corrections_report_id on public.report_corrections (report_id);
create index if not exists ix_report_corrections_corrected_by_id on public.report_corrections (corrected_by_id);
create index if not exists ix_report_corrections_is_demo on public.report_corrections (is_demo);
create index if not exists ix_report_corrections_created_at on public.report_corrections (created_at);

alter table public.idempotency_keys enable row level security;
revoke all on table public.idempotency_keys from anon, authenticated;

alter table public.report_rechecks enable row level security;
revoke all on table public.report_rechecks from anon, authenticated;

alter table public.report_corrections enable row level security;
revoke all on table public.report_corrections from anon, authenticated;

alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (
  action in (
    'REPORT_CREATED',
    'REPORT_CONFIRMED',
    'DUPLICATE_CONFIRMED',
    'REPORT_RECHECKED',
    'REPORT_CORRECTED',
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
