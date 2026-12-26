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
  contact_email text,
  seat_limit integer not null default 5,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint orgs_seat_limit_check check (seat_limit > 0)
);

create table if not exists public.org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  email text not null,
  role member_role not null default 'guide',
  invited_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists org_invites_org_email_idx
  on public.org_invites (org_id, lower(email));

create index if not exists org_invites_email_idx
  on public.org_invites (lower(email));

alter table public.orgs
  add column if not exists contact_email text,
  add column if not exists seat_limit integer not null default 5,
  add column if not exists active boolean not null default true;

alter table public.orgs
  drop constraint if exists orgs_seat_limit_check;

alter table public.orgs
  add constraint orgs_seat_limit_check check (seat_limit > 0);

-- ---------- Profiles (1:1 with auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  tier tier not null default 'guide',
  org_id uuid references public.orgs(id) on delete set null,
  role member_role not null default 'guide',
  -- billing linkage (Paddle) for the self-serve "מדריכה" tier
  paddle_customer_id text,
  paddle_subscription_id text,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists phone text;

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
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
  org_id uuid references public.orgs(id) on delete set null,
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

create table if not exists public.saved_kindergartens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kindergarten_symbol text not null default '',
  authority text not null default '',
  updated_at timestamptz not null default now()
);

create unique index if not exists saved_kindergartens_user_name_idx
  on public.saved_kindergartens (user_id, lower(name));

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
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
alter table public.org_invites enable row level security;
alter table public.saved_kindergartens enable row level security;

-- Profiles: a user can read/update only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Reports: owners may read. Writes go through the server.
drop policy if exists "reports_all_own" on public.reports;
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select using (auth.uid() = user_id);

-- Orgs: a member can read her own org.
drop policy if exists "orgs_select_member" on public.orgs;
create policy "orgs_select_member" on public.orgs
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.org_id = orgs.id
    )
  );

drop policy if exists "saved_kindergartens_all_own" on public.saved_kindergartens;
drop policy if exists "saved_kindergartens_select_own" on public.saved_kindergartens;
create policy "saved_kindergartens_select_own" on public.saved_kindergartens
  for select using (auth.uid() = user_id);

revoke insert, update, delete, truncate on public.reports from anon, authenticated;
revoke insert, update, delete, truncate on public.saved_kindergartens from anon, authenticated;

drop policy if exists "org_invites_select_member" on public.org_invites;
drop policy if exists "org_invites_select_admin" on public.org_invites;
create policy "org_invites_select_admin" on public.org_invites
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.org_id = org_invites.org_id
        and p.role = 'admin'
    )
  );

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  new.org_id := old.org_id;
  new.role := old.role;
  new.tier := old.tier;
  new.paddle_customer_id := old.paddle_customer_id;
  new.paddle_subscription_id := old.paddle_subscription_id;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileged_fields on public.profiles;
create trigger profiles_protect_privileged_fields
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

create or replace function public.protect_report_org_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select p.org_id into new.org_id
    from public.profiles p
    where p.id = new.user_id;
  else
    new.user_id := old.user_id;
    new.org_id := old.org_id;
  end if;
  return new;
end;
$$;

drop trigger if exists reports_protect_org_id on public.reports;
create trigger reports_protect_org_id
  before insert or update on public.reports
  for each row execute function public.protect_report_org_id();

-- Access helpers and the signup gate live in fixes-1-6-3.sql.

-- Paddle fulfillment tables live in paddle.sql (customers, subscriptions).

-- Hili usage events. Audio is never stored.
create table if not exists public.hili_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  report_session_id text,
  audio_seconds numeric not null default 0,
  estimated_cost_agorot integer not null default 0,
  error_code text,
  created_at timestamptz not null default now(),
  constraint hili_usage_events_kind_check check (kind in ('chat', 'transcribe', 'draft'))
);

create index if not exists hili_usage_events_created_idx
  on public.hili_usage_events (created_at desc);

create index if not exists hili_usage_events_user_created_idx
  on public.hili_usage_events (user_id, created_at desc);

create index if not exists hili_usage_events_session_idx
  on public.hili_usage_events (user_id, report_session_id);

alter table public.hili_usage_events enable row level security;

revoke all on public.hili_usage_events from anon, authenticated;

-- Signup consent records. Full script also lives in fixes-1-11-0.sql.
create table if not exists public.legal_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  terms_accepted boolean not null default false,
  privacy_accepted boolean not null default false,
  marketing_opt_in boolean not null default false,
  terms_version text not null,
  privacy_version text not null,
  source text not null default 'signup',
  accepted_at timestamptz not null default now()
);

alter table public.legal_consents enable row level security;
revoke all on public.legal_consents from anon, authenticated;

-- Admin CRM notes and manual account kind. Full script also lives in fixes-1-12-0.sql.
create table if not exists public.crm_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null default 'auto' check (kind in ('auto', 'tester', 'real', 'internal')),
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.crm_contacts enable row level security;
revoke all on public.crm_contacts from anon, authenticated;
