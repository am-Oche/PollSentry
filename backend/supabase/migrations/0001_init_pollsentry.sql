-- PollSentry — Supabase Postgres Schema (9 Tables + Indexes + RLS + Seeds)
-- Follows supabase-postgres-best-practices:
--   - timestamptz for timestamps, text for strings, CHECK constraints for enums
--   - Indexes on every foreign key column and filter columns
--   - RLS enabled on all public tables, using (select auth.uid()) and app_metadata

-- 1. users (mirrors Supabase Auth auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'voter' check (role in ('voter', 'observer', 'admin')),
  polling_unit_code text,
  created_at timestamptz not null default now()
);

-- 2. polling_units (seeded demo list for search-as-you-type)
create table if not exists public.polling_units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  lga text not null,
  state text not null default 'FCT',
  latitude double precision not null,
  longitude double precision not null
);

create index if not exists polling_units_lga_idx on public.polling_units (lga);

-- 3. notices (official INEC notices for Notice Checker)
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body_text text not null,
  source_url text not null,
  issued_at timestamptz not null default now()
);

-- 4. reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id),
  polling_unit_name text not null,
  polling_unit_code text not null,
  lga text not null,
  state text not null default 'FCT',
  latitude double precision not null,
  longitude double precision not null,
  what_happened text not null,
  category text not null check (
    category in (
      'vote_buying',
      'violence_intimidation',
      'missing_materials',
      'late_start',
      'fake_inec_notice',
      'other'
    )
  ),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  photo_url text,
  video_url text,
  voice_url text,
  photo_sha256 text,
  status text not null default 'reported' check (status in ('reported', 'confirmed', 'alerted', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now()
);

create index if not exists reports_reporter_id_idx on public.reports (reporter_id);
create index if not exists reports_polling_unit_code_idx on public.reports (polling_unit_code);
create index if not exists reports_lga_idx on public.reports (lga);
create index if not exists reports_category_idx on public.reports (category);
create index if not exists reports_status_idx on public.reports (status);

-- 5. confirmations (confirmer must differ from reporter)
create table if not exists public.confirmations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  confirmer_id uuid not null references public.users(id),
  note text,
  created_at timestamptz not null default now(),
  constraint uq_confirm_report_user unique (report_id, confirmer_id)
);

create index if not exists confirmations_report_id_idx on public.confirmations (report_id);
create index if not exists confirmations_confirmer_id_idx on public.confirmations (confirmer_id);

-- Enforce in DB that confirmer != reporter
create or replace function public.prevent_self_confirmation()
returns trigger
language plpgsql
as $$
declare
  v_reporter_id uuid;
begin
  select reporter_id into v_reporter_id from public.reports where id = new.report_id;
  if v_reporter_id = new.confirmer_id then
    raise exception 'SELF_CONFIRMATION_FORBIDDEN: confirmer must differ from reporter';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_confirmation on public.confirmations;
create trigger trg_prevent_self_confirmation
  before insert on public.confirmations
  for each row execute function public.prevent_self_confirmation();

-- 6. notice_checks
create table if not exists public.notice_checks (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  notice_id uuid references public.notices(id),
  result text not null check (result in ('matched', 'unverified')),
  checked_at timestamptz not null default now()
);

create index if not exists notice_checks_report_id_idx on public.notice_checks (report_id);
create index if not exists notice_checks_notice_id_idx on public.notice_checks (notice_id);

-- 7. alerts (only created after confirmation + notice check)
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.reports(id) on delete cascade,
  pidgin_text text not null,
  hausa_text text not null,
  yoruba_text text not null,
  igbo_text text not null,
  english_text text not null,
  audio_urls jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists alerts_report_id_idx on public.alerts (report_id);

-- 8. audit_log (append-only hash chain)
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  actor_id uuid not null references public.users(id),
  action text not null check (
    action in (
      'REPORT_CREATED',
      'REPORT_CONFIRMED',
      'REPORT_REJECTED',
      'NOTICE_CHECKED',
      'ALERT_SENT',
      'EVIDENCE_EXPORTED'
    )
  ),
  event_data text not null default '',
  previous_hash text not null,
  hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_report_id_idx on public.audit_log (report_id);
create index if not exists audit_log_actor_id_idx on public.audit_log (actor_id);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only; updates and deletes are forbidden';
end;
$$;

drop trigger if exists trg_audit_log_no_update on public.audit_log;
create trigger trg_audit_log_no_update
  before update or delete on public.audit_log
  for each row execute function public.prevent_audit_log_mutation();

-- 9. report_media
create table if not exists public.report_media (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  file_type text not null check (file_type in ('photo', 'video', 'voice')),
  file_url text not null,
  sha256 text,
  created_at timestamptz not null default now()
);

create index if not exists report_media_report_id_idx on public.report_media (report_id);

-- Row Level Security (RLS)
alter table public.users enable row level security;
alter table public.polling_units enable row level security;
alter table public.notices enable row level security;
alter table public.reports enable row level security;
alter table public.confirmations enable row level security;
alter table public.notice_checks enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_log enable row level security;
alter table public.report_media enable row level security;

-- Public read tables
create policy polling_units_public_read on public.polling_units
  for select to anon, authenticated using (true);

create policy notices_public_read on public.notices
  for select to anon, authenticated using (true);

create policy alerts_public_read on public.alerts
  for select to anon, authenticated using (true);

-- Users read own profile
create policy users_read_own on public.users
  for select to authenticated using (id = (select auth.uid()));

-- Reports: authenticated voters/observers insert own; authenticated read
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));

create policy reports_read_authenticated on public.reports
  for select to authenticated using (true);

-- Confirmations: observer role only (using server-controlled app_metadata)
create policy confirmations_observer_insert on public.confirmations
  for insert to authenticated
  with check (
    confirmer_id = (select auth.uid())
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'observer'
  );

create policy confirmations_read_authenticated on public.confirmations
  for select to authenticated using (true);

create policy notice_checks_read_authenticated on public.notice_checks
  for select to authenticated using (true);

create policy audit_log_admin_read on public.audit_log
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy report_media_read_authenticated on public.report_media
  for select to authenticated using (true);

-- Seed 10 Abuja / FCT demo polling units
insert into public.polling_units (id, name, code, lga, state, latitude, longitude) values
  ('11111111-0000-4000-8000-000000000001', 'Wuse II Primary School', 'FCT/AMAC/01/001', 'AMAC', 'FCT', 9.0765, 7.4754),
  ('11111111-0000-4000-8000-000000000002', 'Garki Model Primary School', 'FCT/AMAC/02/004', 'AMAC', 'FCT', 9.0333, 7.4889),
  ('11111111-0000-4000-8000-000000000003', 'Maitama GSS Gate', 'FCT/AMAC/03/012', 'AMAC', 'FCT', 9.0928, 7.4981),
  ('11111111-0000-4000-8000-000000000004', 'Gwarinpa Estate Primary School', 'FCT/AMAC/04/007', 'AMAC', 'FCT', 9.1095, 7.4042),
  ('11111111-0000-4000-8000-000000000005', 'Nyanya Market Square', 'FCT/AMAC/05/003', 'AMAC', 'FCT', 9.0267, 7.5683),
  ('11111111-0000-4000-8000-000000000006', 'Lugbe FHA Primary School', 'FCT/AMAC/06/009', 'AMAC', 'FCT', 8.9721, 7.3672),
  ('11111111-0000-4000-8000-000000000007', 'Utako Motor Park Junction', 'FCT/AMAC/07/015', 'AMAC', 'FCT', 9.0672, 7.4417),
  ('11111111-0000-4000-8000-000000000008', 'Kubwa Phase II Primary School', 'FCT/BWR/01/002', 'Bwari', 'FCT', 9.1538, 7.3396),
  ('11111111-0000-4000-8000-000000000009', 'Bwari Town Hall', 'FCT/BWR/02/006', 'Bwari', 'FCT', 9.2845, 7.3792),
  ('11111111-0000-4000-8000-000000000010', 'Gwagwalada Central Primary School', 'FCT/GWG/01/008', 'Gwagwalada', 'FCT', 8.9438, 7.0785)
on conflict (code) do nothing;

-- Seed 6 demo-sample notices referencing verified HTTP-200 official INEC portals
insert into public.notices (id, title, body_text, source_url, issued_at) values
  ('99999999-0000-4000-8000-000000000001', '[Demo Sample] INEC Voter Education: Voting Hours (8:30 AM - 2:30 PM)', 'Demo sample based on INEC voter education: accreditation and voting run from 8:30 AM to 2:30 PM. All voters in the queue by 2:30 PM may vote.', 'https://www.inecnigeria.org/voters/education', '2026-11-25T09:00:00Z'),
  ('99999999-0000-4000-8000-000000000002', '[Demo Sample] INEC PVC & BVAS Accreditation Guidelines', 'Demo sample based on INEC PVC/BVAS policy: only voters with a valid Permanent Voter Card (PVC) verified by BVAS may cast a ballot. No manual accreditation without commission approval.', 'https://www.inecnigeria.org/press/devolution-of-permanent-voter-card-pvc-collection-to-registration-areas-wards-na', '2026-11-26T10:00:00Z'),
  ('99999999-0000-4000-8000-000000000003', '[Demo Sample] INEC Polling Unit Locator & Relocations', 'Demo sample referencing INEC''s polling unit locator: verify official polling unit locations and any approved shifts on cvr.inecnigeria.org/locator.', 'https://cvr.inecnigeria.org/locator', '2026-11-28T12:00:00Z'),
  ('99999999-0000-4000-8000-000000000004', '[Demo Sample] INEC IReV Portal & Form EC8A Display', 'Demo sample referencing INEC IReV: presiding officers sign, stamp, and paste Form EC8A at the polling unit and transmit results to IReV.', 'https://inecelectionresults.ng/', '2026-11-29T14:00:00Z'),
  ('99999999-0000-4000-8000-000000000005', '[Demo Sample] INEC Election Calendar & Anti-Vote-Buying Conduct', 'Demo sample referencing INEC election conduct rules: buying or selling votes and cash inducement near a polling unit is an electoral offence.', 'https://www.inecnigeria.org/elections/calendar', '2026-11-30T08:00:00Z'),
  ('99999999-0000-4000-8000-000000000006', '[Demo Sample] INEC Off-Cycle 2026 & Priority Voter Access', 'Demo sample referencing INEC off-cycle election access rules: elderly voters, pregnant women, nursing mothers, and persons with disabilities receive priority queue access.', 'https://www.inecnigeria.org/elections/off-cycle-2026', '2026-12-01T09:30:00Z')
on conflict (id) do nothing;
