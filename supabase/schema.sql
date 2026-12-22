-- רצף (Retzef) — database schema
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run (idempotent).

-- ---------- Enums ----------
do $$ begin
  create type tier as enum ('free', 'guide', 'org');
exception when duplicate_object then null; end $$;

do $$ begin
  create type member_role as enum ('admin', 'guide');
exception when duplicate_object then null; end $$;

-- ---------- Organizations (for the "ארגון" tier) ----------
create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier tier not null default 'org',
  -- billing linkage (Paddle)
  paddle_customer_id text,
  paddle_subscription_id text,
  created_at timestamptz not null default now()
);

-- ---------- Profiles (1:1 with auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  tier tier not null default 'guide',
  org_id uuid references public.orgs(id) on delete set null,
  role member_role not null default 'guide',
  -- billing linkage (Paddle) for the self-serve "מדריכה" tier
  paddle_customer_id text,
  paddle_subscription_id text,
  created_at timestamptz not null default now()
);

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Reports ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- denormalized fields for fast listing / search
  kindergarten_name text not null default '',
  instructor_name text not null default '',
  report_date text not null default '',
  -- full form payload (flat Record<string,string> from the report tool)
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_user_created_idx
  on public.reports (user_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reports_touch_updated_at on public.reports;
create trigger reports_touch_updated_at
  before update on public.reports
  for each row execute function public.touch_updated_at();

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.reports  enable row level security;
alter table public.orgs     enable row level security;

-- Profiles: a user can read/update only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Reports: a guide can do everything only with her own rows.
drop policy if exists "reports_all_own" on public.reports;
create policy "reports_all_own" on public.reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Orgs: a member can read her own org.
drop policy if exists "orgs_select_member" on public.orgs;
create policy "orgs_select_member" on public.orgs
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.org_id = orgs.id
    )
  );

-- Paddle fulfillment tables live in paddle.sql (customers, subscriptions).
