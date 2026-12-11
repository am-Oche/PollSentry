-- PollSentry Demo Mode — isolated demo flag + soft-reset timestamp on reports

alter table public.reports
  add column if not exists is_demo boolean not null default false,
  add column if not exists demo_cleared_at timestamptz null;

create index if not exists ix_reports_is_demo
  on public.reports (is_demo);
