-- Private schema for privileged triggers/internal helpers (not exposed via Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Helper trigger function to keep updated_at current (SECURITY INVOKER)
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

grant usage on schema private to authenticated;
grant execute on function private.set_updated_at() to authenticated;

-- 1. User profiles table (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text check (full_name is null or char_length(full_name) <= 120),
  study_focus text check (study_focus is null or char_length(study_focus) <= 120),
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  monthly_limit integer not null default 10 check (monthly_limit > 0 and monthly_limit <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, study_focus) on table public.profiles to authenticated;

create policy "Users can view own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

create policy "Users can update own profile"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function private.set_updated_at();

-- Trigger on auth.users to provision profile row automatically
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), '')
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        updated_at = now();
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function private.handle_new_user();

-- 2. Study sheets table
create table public.study_sheets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  subject text not null check (char_length(subject) between 1 and 120),
  estimated_read_minutes integer not null default 5 check (estimated_read_minutes between 1 and 180),
  source_filename text check (source_filename is null or char_length(source_filename) <= 255),
  source_mime_type text check (source_mime_type is null or char_length(source_mime_type) <= 100),
  source_size_bytes integer check (source_size_bytes is null or source_size_bytes >= 0),
  sections jsonb not null check (jsonb_typeof(sections) = 'array'),
  quiz jsonb not null check (jsonb_typeof(quiz) = 'array'),
  mastered_section_ids text[] not null default '{}',
  quiz_answers jsonb not null default '{}'::jsonb check (jsonb_typeof(quiz_answers) = 'object'),
  best_quiz_score integer check (best_quiz_score is null or best_quiz_score >= 0),
  last_quiz_score integer check (last_quiz_score is null or last_quiz_score >= 0),
  last_quiz_total integer check (last_quiz_total is null or last_quiz_total >= 0),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index study_sheets_user_id_created_at_idx
on public.study_sheets (user_id, created_at desc);

alter table public.study_sheets enable row level security;
revoke all on table public.study_sheets from anon, authenticated;
grant select, insert, update, delete on table public.study_sheets to authenticated;

create policy "Users can view own study sheets"
on public.study_sheets for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create own study sheets"
on public.study_sheets for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update own study sheets"
on public.study_sheets for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete own study sheets"
on public.study_sheets for delete
to authenticated
using ((select auth.uid()) = user_id);

create trigger study_sheets_set_updated_at
before update on public.study_sheets
for each row
execute function private.set_updated_at();

-- 3. Generation usage & rate-limit ledger (append-only for authenticated users)
create table public.generation_events (
  id bigint generated always as identity primary key,
  request_id uuid not null default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sheet_id uuid references public.study_sheets(id) on delete set null,
  status text not null check (status in ('reserved', 'completed', 'failed')),
  model text not null check (char_length(model) between 1 and 100),
  source_mime_type text check (source_mime_type is null or char_length(source_mime_type) <= 100),
  source_size_bytes integer check (source_size_bytes is null or source_size_bytes >= 0),
  error_message text check (error_message is null or char_length(error_message) <= 500),
  created_at timestamptz not null default now()
);

create index generation_events_user_id_created_at_idx
on public.generation_events (user_id, created_at desc);

create index generation_events_request_id_idx
on public.generation_events (request_id);

create index generation_events_sheet_id_idx
on public.generation_events (sheet_id);

alter table public.generation_events enable row level security;
revoke all on table public.generation_events from anon, authenticated;
grant select, insert on table public.generation_events to authenticated;
grant usage, select on sequence public.generation_events_id_seq to authenticated;

create policy "Users can view own generation events"
on public.generation_events for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert own generation events"
on public.generation_events for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- 4. Atomic quota & rate-limit reservation RPC (SECURITY INVOKER)
create or replace function public.reserve_generation_slot(
  p_request_id uuid,
  p_model text,
  p_source_mime_type text default null,
  p_source_size_bytes integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan_tier text;
  v_monthly_limit integer;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_monthly_used integer;
  v_recent_count integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- Serialize concurrent generation requests per user
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 42));

  select p.plan_tier, p.monthly_limit
  into v_plan_tier, v_monthly_limit
  from public.profiles p
  where p.id = v_uid;

  if not found then
    v_plan_tier := 'free';
    v_monthly_limit := 10;
  end if;

  -- Count completed requests + active in-flight reservations in the current UTC month
  select count(distinct ge.request_id)::integer
  into v_monthly_used
  from public.generation_events ge
  where ge.user_id = v_uid
    and ge.created_at >= v_month_start
    and (
      ge.status = 'completed'
      or (
        ge.status = 'reserved'
        and ge.created_at >= now() - interval '2 minutes'
        and not exists (
          select 1
          from public.generation_events fin
          where fin.request_id = ge.request_id
            and fin.user_id = v_uid
            and fin.status in ('completed', 'failed')
        )
      )
    );

  if v_monthly_used >= v_monthly_limit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'monthly_limit_reached',
      'plan_tier', v_plan_tier,
      'used', v_monthly_used,
      'limit', v_monthly_limit
    );
  end if;

  -- Burst rate limit: max 6 generations started in any 10-minute window
  select count(distinct ge.request_id)::integer
  into v_recent_count
  from public.generation_events ge
  where ge.user_id = v_uid
    and ge.created_at >= now() - interval '10 minutes'
    and ge.status in ('completed', 'reserved');

  if v_recent_count >= 6 then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'rate_limited',
      'plan_tier', v_plan_tier,
      'used', v_monthly_used,
      'limit', v_monthly_limit
    );
  end if;

  insert into public.generation_events (
    request_id,
    user_id,
    status,
    model,
    source_mime_type,
    source_size_bytes
  ) values (
    coalesce(p_request_id, gen_random_uuid()),
    v_uid,
    'reserved',
    p_model,
    p_source_mime_type,
    p_source_size_bytes
  );

  return jsonb_build_object(
    'allowed', true,
    'reason', null,
    'plan_tier', v_plan_tier,
    'used', v_monthly_used + 1,
    'limit', v_monthly_limit
  );
end;
$$;

revoke all on function public.reserve_generation_slot(uuid, text, text, integer) from public, anon;
grant execute on function public.reserve_generation_slot(uuid, text, text, integer) to authenticated;

-- 5. Monthly usage summary RPC (SECURITY INVOKER)
create or replace function public.get_monthly_usage()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan_tier text;
  v_monthly_limit integer;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_monthly_used integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select p.plan_tier, p.monthly_limit
  into v_plan_tier, v_monthly_limit
  from public.profiles p
  where p.id = v_uid;

  if not found then
    v_plan_tier := 'free';
    v_monthly_limit := 10;
  end if;

  select count(distinct ge.request_id)::integer
  into v_monthly_used
  from public.generation_events ge
  where ge.user_id = v_uid
    and ge.created_at >= v_month_start
    and ge.status = 'completed';

  return jsonb_build_object(
    'plan_tier', v_plan_tier,
    'used', v_monthly_used,
    'limit', v_monthly_limit,
    'resets_at', (v_month_start + interval '1 month')
  );
end;
$$;

revoke all on function public.get_monthly_usage() from public, anon;
grant execute on function public.get_monthly_usage() to authenticated;
