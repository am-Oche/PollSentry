-- PollSentry Steps 14 & 15 — Second-Observer Review + Face Blur & EXIF Metadata

alter table public.users
  add column if not exists can_second_review boolean not null default false;

alter table public.audit_log
  alter column report_id drop not null;

alter table public.reports
  add column if not exists photo_blurred_url text null,
  add column if not exists faces_blurred_count integer not null default 0,
  add column if not exists photo_exif_stripped boolean not null default false,
  add column if not exists photo_size_kb_before integer null,
  add column if not exists photo_size_kb_after integer null,
  add column if not exists unblurred_face_index integer null,
  add column if not exists unblur_reason text null,
  add column if not exists unblurred_by_observer_id uuid null references public.users(id),
  add column if not exists unblurred_at timestamptz null;

create index if not exists ix_reports_unblurred_by_observer_id
  on public.reports (unblurred_by_observer_id);

create table if not exists public.rejection_reviews (
  id uuid primary key,
  report_id uuid not null references public.reports(id) on delete cascade,
  rejected_by_observer_id uuid not null references public.users(id),
  rejection_reason text not null,
  rejected_at timestamptz not null default now(),
  reviewed_by_observer_id uuid null references public.users(id),
  review_decision varchar(32) null,
  review_note text null,
  reviewed_at timestamptz null
);

create index if not exists ix_rejection_reviews_report_id
  on public.rejection_reviews (report_id);
create index if not exists ix_rejection_reviews_rejected_by_observer_id
  on public.rejection_reviews (rejected_by_observer_id);
create index if not exists ix_rejection_reviews_reviewed_by_observer_id
  on public.rejection_reviews (reviewed_by_observer_id);

alter table public.rejection_reviews enable row level security;
