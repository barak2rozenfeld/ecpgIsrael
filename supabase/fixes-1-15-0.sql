-- Version 1.15.0
-- 1. Approval of the terms before payment is stored with the transaction.
-- 2. The monthly allowance of Hili is checked and used in one locked step.
-- 3. Joining an organization no longer hands over reports written before it.

-- 1. Approval before payment ------------------------------------------------

alter table public.legal_consents
  add column if not exists paddle_transaction_id text;

create unique index if not exists legal_consents_transaction_key
  on public.legal_consents (paddle_transaction_id);

-- 2. Hili allowance ---------------------------------------------------------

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

-- A report is counted once in a month. The number of messages has its own limit.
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

revoke all on function public.hili_month_usage(uuid) from public, anon, authenticated;
grant execute on function public.hili_month_usage(uuid) to service_role;
revoke all on function public.hili_report_covered(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_report_covered(uuid, text, integer, integer) to service_role;
revoke all on function public.hili_claim_request(uuid, text, text, numeric, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_claim_request(uuid, text, text, numeric, integer, integer, integer, integer, integer) to service_role;
revoke all on function public.hili_count_report(uuid, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.hili_count_report(uuid, text, integer, integer, integer) to service_role;

-- 3. Organizations ----------------------------------------------------------

create or replace function public.accept_org_invite(p_user_id uuid, p_email text)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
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
$function$;
