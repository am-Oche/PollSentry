-- PollSentry Observer Check-In — accredited observer arrival & checkout history

create table if not exists public.observer_checkins (
  id uuid primary key default gen_random_uuid(),
  observer_id uuid not null references public.users(id),
  polling_unit_code text not null,
  polling_unit_name text not null,
  latitude double precision null,
  longitude double precision null,
  checked_in_at timestamptz not null default now(),
  checked_out_at timestamptz null,
  is_demo boolean not null default false,
  demo_cleared_at timestamptz null
);

create index if not exists ix_observer_checkins_observer_id
  on public.observer_checkins (observer_id);
create index if not exists ix_observer_checkins_polling_unit_code
  on public.observer_checkins (polling_unit_code);
create index if not exists ix_observer_checkins_checked_out_at
  on public.observer_checkins (checked_out_at);
create index if not exists ix_observer_checkins_is_demo
  on public.observer_checkins (is_demo);

alter table public.observer_checkins enable row level security;

create policy observer_checkins_own_read on public.observer_checkins
  for select to authenticated
  using (observer_id = (select auth.uid()));

create policy observer_checkins_admin_read on public.observer_checkins
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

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
    'OBSERVER_CHECKED_IN',
    'OBSERVER_CHECKED_OUT',
    'EVIDENCE_EXPORTED'
  )
);
