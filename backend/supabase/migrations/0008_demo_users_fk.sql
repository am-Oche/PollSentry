-- PollSentry: allow the two seeded demo users (no login) to exist in public.users
-- They have fixed ids and no Supabase Auth account, so the auth.users foreign key
-- from 0001 rejects them. Real users are still created only through Supabase Auth.

alter table public.users drop constraint if exists users_id_fkey;
