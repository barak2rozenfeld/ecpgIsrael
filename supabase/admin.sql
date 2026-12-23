-- Admin, coupons, and account activity.
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run.

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  plan_id text not null default 'guide' check (plan_id in ('basic', 'guide', 'all')),
  benefit_type text not null default 'intro_price' check (benefit_type in ('intro_price', 'percent')),
  intro_price text,
  percent_off integer check (percent_off is null or (percent_off > 0 and percent_off <= 100)),
  duration_months integer not null default 3 check (duration_months > 0),
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  times_used integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  note text not null default '',
  paddle_discount_id text,
  created_at timestamptz not null default now()
);

alter table public.coupons
  add column if not exists paddle_discount_id text;

alter table public.profiles
  add column if not exists brand_logo text;

create table if not exists public.account_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text,
  event text not null check (event in ('signup', 'delete')),
  created_at timestamptz not null default now()
);

create index if not exists account_events_created_idx
  on public.account_events (created_at desc);

alter table public.coupons enable row level security;
alter table public.account_events enable row level security;

-- No public policies: only the service role reads and writes these tables.

create or replace function public.log_account_signup()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.account_events (user_id, email, event)
  values (new.id, new.email, 'signup');
  return new;
end;
$$;

create or replace function public.log_account_delete()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.account_events (user_id, email, event)
  values (old.id, old.email, 'delete');
  return old;
end;
$$;

drop trigger if exists on_auth_user_signup_log on auth.users;
create trigger on_auth_user_signup_log
  after insert on auth.users
  for each row execute function public.log_account_signup();

drop trigger if exists on_auth_user_delete_log on auth.users;
create trigger on_auth_user_delete_log
  before delete on auth.users
  for each row execute function public.log_account_delete();

insert into public.coupons (
  code, plan_id, benefit_type, intro_price, duration_months, active, note
)
values (
  'PRO3',
  'guide',
  'intro_price',
  '₪29',
  3,
  true,
  '3 חודשים ראשונים במסלול מקצועי ב־₪29'
)
on conflict (code) do nothing;
