-- PollSentry: "All good here" taps with queue length (count only, never triggers an alert)

create table if not exists public.all_good_taps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id),
  polling_unit_code text not null,
  queue text not null check (queue in ('short', 'medium', 'long')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ix_all_good_taps_user_id
  on public.all_good_taps (user_id);
create index if not exists ix_all_good_taps_polling_unit_code
  on public.all_good_taps (polling_unit_code);
create index if not exists ix_all_good_taps_is_demo
  on public.all_good_taps (is_demo);
create index if not exists ix_all_good_taps_created_at
  on public.all_good_taps (created_at);

-- Backend only, same as 0009: no policies and no direct permissions
alter table public.all_good_taps enable row level security;
revoke all on table public.all_good_taps from anon, authenticated;
