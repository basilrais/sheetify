create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  used_free_sheet boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;

-- Keep waitlist emails strictly private: block direct anon/authenticated Data API access.
-- All lookups and updates happen inside server-side API routes using SUPABASE_SERVICE_ROLE_KEY.
revoke all on table public.waitlist from anon, authenticated;
grant select, insert, update, delete on table public.waitlist to service_role;
