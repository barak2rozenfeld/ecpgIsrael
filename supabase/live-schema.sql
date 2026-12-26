-- Snapshot of the live database structure (public schema), taken for version 1.15.0.
-- Run on an empty Supabase project to rebuild tables, constraints, functions, triggers and access rules.
-- It holds no user data. After restoring, check Auth settings and email templates in the dashboard.

set check_function_bodies = off;

create type public.member_role as enum ('admin', 'guide');

create type public.tier as enum ('free', 'guide', 'org');

create extension if not exists "pgcrypto";

create extension if not exists "uuid-ossp";

create table if not exists public.account_events (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  email text,
  event text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.coupons (
  id uuid default gen_random_uuid() not null,
  code text not null,
  plan_id text default 'guide'::text not null,
  benefit_type text default 'intro_price'::text not null,
  intro_price text,
  percent_off integer,
  duration_months integer default 3 not null,
  max_redemptions integer,
  times_used integer default 0 not null,
  expires_at timestamp with time zone,
  active boolean default true not null,
  note text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  paddle_discount_id text
);

create table if not exists public.crm_contacts (
  user_id uuid not null,
  kind text default 'auto'::text not null,
  note text default ''::text not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.customers (
  customer_id text not null,
  email text not null,
  last_event_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.deleted_account_holds (
  email text not null,
  customer_id text,
  subscription_id text,
  deleted_at timestamp with time zone default now() not null
);

create table if not exists public.hili_usage_events (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kind text not null,
  report_session_id text,
  audio_seconds numeric default 0 not null,
  estimated_cost_agorot integer default 0 not null,
  error_code text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.legal_consents (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  email text not null,
  terms_accepted boolean default false not null,
  privacy_accepted boolean default false not null,
  marketing_opt_in boolean default false not null,
  terms_version text not null,
  privacy_version text not null,
  source text default 'signup'::text not null,
  accepted_at timestamp with time zone default now() not null,
  paddle_transaction_id text
);

create table if not exists public.org_invites (
  id uuid default gen_random_uuid() not null,
  org_id uuid not null,
  email text not null,
  role member_role default 'guide'::member_role not null,
  invited_by uuid,
  accepted_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.orgs (
  id uuid default gen_random_uuid() not null,
  name text not null,
  tier tier default 'org'::tier not null,
  paddle_customer_id text,
  paddle_subscription_id text,
  created_at timestamp with time zone default now() not null,
  contact_email text,
  seat_limit integer default 5 not null,
  active boolean default true not null
);

create table if not exists public.profiles (
  id uuid not null,
  full_name text,
  tier tier default 'guide'::tier not null,
  org_id uuid,
  role member_role default 'guide'::member_role not null,
  paddle_customer_id text,
  paddle_subscription_id text,
  created_at timestamp with time zone default now() not null,
  brand_logo text,
  phone text
);

create table if not exists public.rate_limits (
  key text not null,
  window_start timestamp with time zone not null,
  hits integer default 0 not null
);

create table if not exists public.reports (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kindergarten_name text default ''::text not null,
  instructor_name text default ''::text not null,
  report_date text default ''::text not null,
  data jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  org_id uuid
);

create table if not exists public.saved_kindergartens (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  kindergarten_symbol text default ''::text not null,
  authority text default ''::text not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.subscriptions (
  subscription_id text not null,
  customer_id text not null,
  status text not null,
  price_id text not null,
  product_id text not null,
  scheduled_change_action text,
  scheduled_change_at timestamp with time zone,
  last_event_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

alter table public.account_events add constraint account_events_event_check CHECK ((event = ANY (ARRAY['signup'::text, 'delete'::text])));

alter table public.account_events add constraint account_events_pkey PRIMARY KEY (id);

alter table public.coupons add constraint coupons_benefit_type_check CHECK ((benefit_type = ANY (ARRAY['intro_price'::text, 'percent'::text])));

alter table public.coupons add constraint coupons_code_key UNIQUE (code);

alter table public.coupons add constraint coupons_duration_months_check CHECK ((duration_months > 0));

alter table public.coupons add constraint coupons_max_redemptions_check CHECK (((max_redemptions IS NULL) OR (max_redemptions > 0)));

alter table public.coupons add constraint coupons_percent_off_check CHECK (((percent_off IS NULL) OR ((percent_off > 0) AND (percent_off <= 100))));

alter table public.coupons add constraint coupons_pkey PRIMARY KEY (id);

alter table public.coupons add constraint coupons_plan_id_check CHECK ((plan_id = ANY (ARRAY['basic'::text, 'guide'::text, 'all'::text])));

alter table public.crm_contacts add constraint crm_contacts_kind_check CHECK ((kind = ANY (ARRAY['auto'::text, 'tester'::text, 'real'::text, 'internal'::text])));

alter table public.crm_contacts add constraint crm_contacts_pkey PRIMARY KEY (user_id);

alter table public.customers add constraint customers_pkey PRIMARY KEY (customer_id);

alter table public.deleted_account_holds add constraint deleted_account_holds_pkey PRIMARY KEY (email);

alter table public.hili_usage_events add constraint hili_usage_events_kind_check CHECK ((kind = ANY (ARRAY['chat'::text, 'transcribe'::text, 'draft'::text])));

alter table public.hili_usage_events add constraint hili_usage_events_pkey PRIMARY KEY (id);

alter table public.legal_consents add constraint legal_consents_pkey PRIMARY KEY (id);

alter table public.org_invites add constraint org_invites_pkey PRIMARY KEY (id);

alter table public.orgs add constraint orgs_pkey PRIMARY KEY (id);

alter table public.orgs add constraint orgs_seat_limit_check CHECK ((seat_limit > 0));

alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);

alter table public.rate_limits add constraint rate_limits_pkey PRIMARY KEY (key, window_start);

alter table public.reports add constraint reports_pkey PRIMARY KEY (id);

alter table public.saved_kindergartens add constraint saved_kindergartens_pkey PRIMARY KEY (id);

alter table public.subscriptions add constraint subscriptions_pkey PRIMARY KEY (subscription_id);

alter table public.crm_contacts add constraint crm_contacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.hili_usage_events add constraint hili_usage_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.legal_consents add constraint legal_consents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public.org_invites add constraint org_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public.org_invites add constraint org_invites_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.profiles add constraint profiles_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE SET NULL;

alter table public.reports add constraint reports_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE SET NULL;

alter table public.reports add constraint reports_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.saved_kindergartens add constraint saved_kindergartens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.subscriptions add constraint subscriptions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(customer_id);

CREATE INDEX account_events_created_idx ON public.account_events USING btree (created_at DESC);

CREATE INDEX customers_email_idx ON public.customers USING btree (lower(email));

CREATE INDEX hili_usage_events_created_idx ON public.hili_usage_events USING btree (created_at DESC);

CREATE INDEX hili_usage_events_session_idx ON public.hili_usage_events USING btree (user_id, report_session_id);

CREATE INDEX hili_usage_events_user_created_idx ON public.hili_usage_events USING btree (user_id, created_at DESC);

CREATE INDEX legal_consents_accepted_idx ON public.legal_consents USING btree (accepted_at DESC);

CREATE INDEX legal_consents_email_idx ON public.legal_consents USING btree (lower(email));

CREATE INDEX legal_consents_user_idx ON public.legal_consents USING btree (user_id);

CREATE UNIQUE INDEX legal_consents_transaction_key ON public.legal_consents USING btree (paddle_transaction_id);

CREATE INDEX org_invites_email_idx ON public.org_invites USING btree (lower(email));

CREATE UNIQUE INDEX org_invites_org_email_idx ON public.org_invites USING btree (org_id, lower(email));

CREATE INDEX reports_org_created_idx ON public.reports USING btree (org_id, created_at DESC);

CREATE INDEX reports_user_created_idx ON public.reports USING btree (user_id, created_at DESC);

CREATE UNIQUE INDEX saved_kindergartens_user_name_idx ON public.saved_kindergartens USING btree (user_id, lower(name));

CREATE INDEX subscriptions_customer_idx ON public.subscriptions USING btree (customer_id);

CREATE OR REPLACE FUNCTION public.accept_org_invite(p_user_id uuid, p_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  invite public.org_invites%rowtype;
  profile public.profiles%rowtype;
  org_row public.orgs%rowtype;
  member_count integer;
begin
  select * into invite
  from public.org_invites
  where lower(email) = lower(trim(p_email))
    and accepted_at is null
  order by created_at desc
  limit 1
  for update;

  if not found then
    return null;
  end if;

  select * into org_row
  from public.orgs
  where id = invite.org_id
  for update;

  if not found or org_row.active is false then
    raise exception 'org_inactive';
  end if;

  select * into profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'profile_missing';
  end if;

  if profile.org_id is not null and profile.org_id <> invite.org_id then
    raise exception 'already_in_other_org';
  end if;

  select count(*) into member_count
  from public.profiles
  where org_id = invite.org_id;

  if profile.org_id is distinct from invite.org_id
     and member_count >= coalesce(org_row.seat_limit, 5) then
    raise exception 'org_full';
  end if;

  update public.profiles
  set org_id = invite.org_id,
      role = invite.role,
      tier = 'org'
  where id = p_user_id;

  update public.org_invites
  set accepted_at = now()
  where id = invite.id;

  -- Reports from before joining stay private. New reports get the
  -- organization when they are saved.
  return invite.org_id;
end;
$function$
;

create or replace function public.hili_month_usage(p_user_id uuid)
returns table (reports integer, messages integer, audio_seconds numeric, site_reports integer)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    (count(*) filter (where e.user_id = p_user_id and e.kind = 'draft'))::integer,
    (count(*) filter (where e.user_id = p_user_id and e.kind = 'chat'))::integer,
    coalesce(sum(e.audio_seconds) filter (where e.user_id = p_user_id and e.kind = 'transcribe'), 0),
    (count(*) filter (where e.kind = 'draft'))::integer
  from public.hili_usage_events e
  where e.error_code is null
    and e.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
$function$;

-- One unit covers a limited number of messages about one report.
create or replace function public.hili_report_covered(
  p_user_id uuid,
  p_report_key text,
  p_messages_per_report integer,
  p_pending integer
)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select count(*) filter (where e.kind = 'draft') > 0
  from public.hili_usage_events e
  where e.user_id = p_user_id
    and e.report_session_id = p_report_key
    and e.error_code is null
    and e.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
$function$;

-- Check the limits and write the request down before the provider is called.
create or replace function public.hili_claim_request(
  p_user_id uuid,
  p_kind text,
  p_report_key text,
  p_audio_seconds numeric,
  p_cost_agorot integer,
  p_report_limit integer,
  p_site_limit integer,
  p_messages_per_report integer,
  p_audio_limit_seconds integer
)
returns table (status text, event_id uuid)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  used record;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('hili:' || p_user_id::text, 0));
  select * into used from public.hili_month_usage(p_user_id);

  if not public.hili_report_covered(p_user_id, p_report_key, p_messages_per_report, 0) then
    if used.reports >= p_report_limit then
      return query select 'account_limit'::text, null::uuid;
      return;
    end if;
    if used.site_reports >= p_site_limit then
      return query select 'site_limit'::text, null::uuid;
      return;
    end if;
  end if;

  -- Also covers conversations that never became a report.
  if p_kind = 'chat' and used.messages >= p_report_limit * p_messages_per_report then
    return query select 'message_limit'::text, null::uuid;
    return;
  end if;
  if p_kind = 'transcribe' and used.audio_seconds + p_audio_seconds > p_audio_limit_seconds then
    return query select 'audio_limit'::text, null::uuid;
    return;
  end if;

  insert into public.hili_usage_events
    (user_id, kind, report_session_id, audio_seconds, estimated_cost_agorot)
  values (p_user_id, p_kind, p_report_key, coalesce(p_audio_seconds, 0), coalesce(p_cost_agorot, 0))
  returning id into new_id;

  return query select 'ok'::text, new_id;
end;
$function$;

-- Take one report from the allowance, once, when Hili filled something in it.
-- The message that is being answered is already written down.
create or replace function public.hili_count_report(
  p_user_id uuid,
  p_report_key text,
  p_report_limit integer,
  p_site_limit integer,
  p_messages_per_report integer
)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  used record;
begin
  perform pg_advisory_xact_lock(hashtextextended('hili:' || p_user_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('hili:site', 0));
  if public.hili_report_covered(p_user_id, p_report_key, p_messages_per_report, 1) then
    return 'already';
  end if;
  select * into used from public.hili_month_usage(p_user_id);
  if used.reports >= p_report_limit then
    return 'account_limit';
  end if;
  if used.site_reports >= p_site_limit then
    return 'site_limit';
  end if;
  insert into public.hili_usage_events (user_id, kind, report_session_id)
  values (p_user_id, 'draft', p_report_key);
  return 'counted';
end;
$function$;

CREATE OR REPLACE FUNCTION public.customer_ids_for_email(p_email text)
 RETURNS TABLE(customer_id text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.customer_id
  from public.customers c
  where lower(c.email) = lower(trim(p_email));
$function$
;

CREATE OR REPLACE FUNCTION public.email_may_create_account(p_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  normalized text := lower(trim(coalesce(p_email, '')));
  hold_sub text;
  hold_customer text;
begin
  if normalized = '' then
    return false;
  end if;

  select h.subscription_id, h.customer_id
    into hold_sub, hold_customer
  from public.deleted_account_holds h
  where lower(h.email) = normalized
  limit 1;

  if found then
    if hold_sub is not null and exists (
      select 1
      from public.subscriptions s
      where s.subscription_id = hold_sub
        and s.status in ('active', 'trialing', 'past_due')
        and s.price_id = any (public.paid_catalog_price_ids())
    ) then
      return false;
    end if;
  end if;

  if exists (
    select 1
    from public.org_invites i
    join public.orgs o on o.id = i.org_id
    where lower(i.email) = normalized
      and i.accepted_at is null
      and o.active is distinct from false
  ) then
    return true;
  end if;

  return exists (
    select 1
    from public.customers c
    join public.subscriptions s on s.customer_id = c.customer_id
    where lower(c.email) = normalized
      and s.status in ('active', 'trialing', 'past_due')
      and s.price_id = any (public.paid_catalog_price_ids())
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.enforce_paid_or_invited_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.email_may_create_account(new.email) then
    raise exception 'signup_not_allowed';
  end if;
  if coalesce(new.raw_user_meta_data->>'accepted_legal', '') <> 'true'
     and not exists (select 1 from public.pending_invite_for_email(new.email)) then
    raise exception 'signup_not_allowed';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.find_user_id_by_email(p_email text)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select id
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
  on conflict (id) do nothing;

  if coalesce(new.raw_user_meta_data->>'accepted_legal', '') = 'true'
     and new.raw_user_meta_data ? 'terms_version' then
    insert into public.legal_consents (
      user_id, email, terms_accepted, privacy_accepted, marketing_opt_in,
      terms_version, privacy_version, source
    )
    values (
      new.id,
      lower(trim(coalesce(new.email, ''))),
      true,
      true,
      coalesce(new.raw_user_meta_data->>'marketing_opt_in', '') = 'true',
      left(coalesce(new.raw_user_meta_data->>'terms_version', 'unknown'), 40),
      left(coalesce(new.raw_user_meta_data->>'privacy_version', 'unknown'), 40),
      'signup'
    );
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  total integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, bucket, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into total;
  delete from public.rate_limits where window_start < now() - interval '2 days';
  return total <= p_max;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.link_paddle_customer(p_email text, p_customer_id text, p_subscription_id text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_email is null or p_email like 'deleted+%@invalid.local' then
    return;
  end if;
  if exists (
    select 1
    from public.deleted_account_holds h
    where h.customer_id = p_customer_id
       or lower(h.email) = lower(trim(p_email))
  ) then
    return;
  end if;

  update public.profiles as p
  set
    paddle_customer_id = p_customer_id,
    paddle_subscription_id = coalesce(p_subscription_id, p.paddle_subscription_id)
  from auth.users as u
  where u.id = p.id
    and lower(u.email) = lower(p_email);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.log_account_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.account_events (user_id, email, event)
  values (old.id, old.email, 'delete');
  return old;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.log_account_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.account_events (user_id, email, event)
  values (new.id, new.email, 'signup');
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.org_member_emails(p_org_id uuid)
 RETURNS TABLE(id uuid, email text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select p.id, u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.org_id = p_org_id;
$function$
;

CREATE OR REPLACE FUNCTION public.paid_catalog_price_ids()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select array[
    -- live: basic 29, professional 39 (existing subscribers), professional 49
    'pri_01mafmrqrje4dhx9kxegaf3tg4',
    'pri_01mafmrr0qxc6rw4385rta9pac',
    'pri_01mammnyqrbh2j5mtv6vafzdev',
    -- sandbox: basic 29, professional 39, professional 49
    'pri_01maftwc86d5avy27xdtt8bptv',
    'pri_01maftwcr6dta4t4whsy6ajtr1',
    'pri_01mammp5gje3qytx87626mdhjj'
  ]::text[];
$function$
;

CREATE OR REPLACE FUNCTION public.pending_invite_for_email(p_email text)
 RETURNS TABLE(id uuid, org_id uuid, email text, role member_role)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select i.id, i.org_id, i.email, i.role
  from public.org_invites i
  where lower(i.email) = lower(trim(p_email))
    and i.accepted_at is null
  order by i.created_at desc
  limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.protect_report_org_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_paddle_customer(p_customer_id text, p_email text, p_last_event_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  held boolean;
  next_email text;
begin
  select exists (
    select 1
    from public.deleted_account_holds h
    where h.customer_id = p_customer_id
       or lower(h.email) = lower(trim(p_email))
  ) into held;

  next_email := case
    when held then 'deleted+' || p_customer_id || '@invalid.local'
    else p_email
  end;

  insert into public.customers (customer_id, email, last_event_at)
  values (p_customer_id, next_email, p_last_event_at)
  on conflict (customer_id) do update set
    email = excluded.email,
    last_event_at = excluded.last_event_at
  where public.customers.last_event_at is null
     or excluded.last_event_at is null
     or public.customers.last_event_at <= excluded.last_event_at;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_paddle_subscription(p_subscription_id text, p_customer_id text, p_status text, p_price_id text, p_product_id text, p_scheduled_change_action text, p_scheduled_change_at timestamp with time zone, p_last_event_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.subscriptions (
    subscription_id,
    customer_id,
    status,
    price_id,
    product_id,
    scheduled_change_action,
    scheduled_change_at,
    last_event_at
  )
  values (
    p_subscription_id,
    p_customer_id,
    p_status,
    p_price_id,
    p_product_id,
    p_scheduled_change_action,
    p_scheduled_change_at,
    p_last_event_at
  )
  on conflict (subscription_id) do update set
    customer_id = excluded.customer_id,
    status = excluded.status,
    price_id = excluded.price_id,
    product_id = excluded.product_id,
    scheduled_change_action = excluded.scheduled_change_action,
    scheduled_change_at = excluded.scheduled_change_at,
    last_event_at = excluded.last_event_at
  where public.subscriptions.last_event_at is null
     or excluded.last_event_at is null
     or public.subscriptions.last_event_at <= excluded.last_event_at;
end;
$function$
;

CREATE TRIGGER customers_touch_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

CREATE TRIGGER on_auth_user_delete_log BEFORE DELETE ON auth.users FOR EACH ROW EXECUTE FUNCTION log_account_delete();

CREATE TRIGGER on_auth_user_signup_gate BEFORE INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION enforce_paid_or_invited_signup();

CREATE TRIGGER on_auth_user_signup_log AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION log_account_signup();

CREATE TRIGGER profiles_protect_privileged_fields BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION protect_profile_privileged_fields();

CREATE TRIGGER reports_protect_org_id BEFORE INSERT OR UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION protect_report_org_id();

CREATE TRIGGER reports_touch_updated_at BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER subscriptions_touch_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

alter table public.account_events enable row level security;

alter table public.coupons enable row level security;

alter table public.crm_contacts enable row level security;

alter table public.customers enable row level security;

alter table public.deleted_account_holds enable row level security;

alter table public.hili_usage_events enable row level security;

alter table public.legal_consents enable row level security;

alter table public.org_invites enable row level security;

alter table public.orgs enable row level security;

alter table public.profiles enable row level security;

alter table public.rate_limits enable row level security;

alter table public.reports enable row level security;

alter table public.saved_kindergartens enable row level security;

alter table public.subscriptions enable row level security;

create policy org_invites_select_admin on public.org_invites as PERMISSIVE for SELECT to public using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.org_id = org_invites.org_id) AND (p.role = 'admin'::member_role)))));

create policy orgs_select_member on public.orgs as PERMISSIVE for SELECT to public using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.org_id = orgs.id)))));

create policy profiles_select_own on public.profiles as PERMISSIVE for SELECT to public using ((auth.uid() = id));

create policy profiles_update_own on public.profiles as PERMISSIVE for UPDATE to public using ((auth.uid() = id));

create policy reports_select_own on public.reports as PERMISSIVE for SELECT to public using ((auth.uid() = user_id));

create policy saved_kindergartens_select_own on public.saved_kindergartens as PERMISSIVE for SELECT to public using ((auth.uid() = user_id));

revoke all on public.account_events from anon;

revoke all on public.account_events from authenticated;
grant SELECT on public.account_events to authenticated;

revoke all on public.coupons from anon;

revoke all on public.coupons from authenticated;
grant SELECT on public.coupons to authenticated;

revoke all on public.crm_contacts from anon;

revoke all on public.crm_contacts from authenticated;

revoke all on public.customers from anon;

revoke all on public.customers from authenticated;
grant SELECT on public.customers to authenticated;

revoke all on public.deleted_account_holds from anon;

revoke all on public.deleted_account_holds from authenticated;
grant SELECT on public.deleted_account_holds to authenticated;

revoke all on public.hili_usage_events from anon;

revoke all on public.hili_usage_events from authenticated;

revoke all on public.legal_consents from anon;

revoke all on public.legal_consents from authenticated;

revoke all on public.org_invites from anon;

revoke all on public.org_invites from authenticated;
grant SELECT on public.org_invites to authenticated;

revoke all on public.orgs from anon;

revoke all on public.orgs from authenticated;
grant SELECT on public.orgs to authenticated;

revoke all on public.profiles from anon;

revoke all on public.profiles from authenticated;
grant SELECT on public.profiles to authenticated;

revoke all on public.rate_limits from anon;

revoke all on public.rate_limits from authenticated;

revoke all on public.reports from anon;

revoke all on public.reports from authenticated;
grant SELECT on public.reports to authenticated;

revoke all on public.saved_kindergartens from anon;

revoke all on public.saved_kindergartens from authenticated;
grant SELECT on public.saved_kindergartens to authenticated;

revoke all on public.subscriptions from anon;

revoke all on public.subscriptions from authenticated;
grant SELECT on public.subscriptions to authenticated;

revoke all on function public.accept_org_invite(p_user_id uuid, p_email text) from public, anon, authenticated;
grant execute on function public.accept_org_invite(p_user_id uuid, p_email text) to service_role;
revoke all on function public.hili_month_usage(uuid) from public, anon, authenticated;
grant execute on function public.hili_month_usage(uuid) to service_role;
revoke all on function public.hili_report_covered(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_report_covered(uuid, text, integer, integer) to service_role;
revoke all on function public.hili_claim_request(uuid, text, text, numeric, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_claim_request(uuid, text, text, numeric, integer, integer, integer, integer, integer) to service_role;
revoke all on function public.hili_count_report(uuid, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_count_report(uuid, text, integer, integer, integer) to service_role;

revoke all on function public.customer_ids_for_email(p_email text) from public, anon, authenticated;
grant execute on function public.customer_ids_for_email(p_email text) to service_role;

revoke all on function public.email_may_create_account(p_email text) from public, anon, authenticated;
grant execute on function public.email_may_create_account(p_email text) to service_role;

revoke all on function public.enforce_paid_or_invited_signup() from public, anon, authenticated;
grant execute on function public.enforce_paid_or_invited_signup() to service_role;

revoke all on function public.find_user_id_by_email(p_email text) from public, anon, authenticated;
grant execute on function public.find_user_id_by_email(p_email text) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

revoke all on function public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer) to service_role;

revoke all on function public.link_paddle_customer(p_email text, p_customer_id text, p_subscription_id text) from public, anon, authenticated;
grant execute on function public.link_paddle_customer(p_email text, p_customer_id text, p_subscription_id text) to service_role;

revoke all on function public.log_account_delete() from public, anon, authenticated;
grant execute on function public.log_account_delete() to service_role;

revoke all on function public.log_account_signup() from public, anon, authenticated;
grant execute on function public.log_account_signup() to service_role;

revoke all on function public.org_member_emails(p_org_id uuid) from public, anon, authenticated;
grant execute on function public.org_member_emails(p_org_id uuid) to service_role;

revoke all on function public.paid_catalog_price_ids() from public, anon, authenticated;
grant execute on function public.paid_catalog_price_ids() to service_role;

revoke all on function public.pending_invite_for_email(p_email text) from public, anon, authenticated;
grant execute on function public.pending_invite_for_email(p_email text) to service_role;

revoke all on function public.protect_profile_privileged_fields() from public, anon, authenticated;
grant execute on function public.protect_profile_privileged_fields() to service_role;

revoke all on function public.protect_report_org_id() from public, anon, authenticated;
grant execute on function public.protect_report_org_id() to service_role;

revoke all on function public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.rls_auto_enable() to service_role;

revoke all on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.touch_updated_at() to service_role;

revoke all on function public.upsert_paddle_customer(p_customer_id text, p_email text, p_last_event_at timestamp with time zone) from public, anon, authenticated;
grant execute on function public.upsert_paddle_customer(p_customer_id text, p_email text, p_last_event_at timestamp with time zone) to service_role;

revoke all on function public.upsert_paddle_subscription(p_subscription_id text, p_customer_id text, p_status text, p_price_id text, p_product_id text, p_scheduled_change_action text, p_scheduled_change_at timestamp with time zone, p_last_event_at timestamp with time zone) from public, anon, authenticated;
grant execute on function public.upsert_paddle_subscription(p_subscription_id text, p_customer_id text, p_status text, p_price_id text, p_product_id text, p_scheduled_change_action text, p_scheduled_change_at timestamp with time zone, p_last_event_at timestamp with time zone) to service_role;
