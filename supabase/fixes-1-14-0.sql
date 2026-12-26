-- 1.14.0: rate limits, fewer grants, and consent that signup cannot skip.

-- 1. Rate limits, shared by all server instances. Only the server may use them.
create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.hit_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_max integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  bucket timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  total integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, bucket, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into total;

  delete from public.rate_limits where window_start < now() - interval '2 days';

  return total <= p_max;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

-- 2. A new account needs an approval of the terms, unless it was invited to an
--    organization. This also covers a signup that skips the site's own form.
create or replace function public.enforce_paid_or_invited_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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
$$;

-- 3. The approval is recorded together with the account.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
  on conflict (id) do nothing;

  -- The site sends the versions that were approved, and only then it is recorded.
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
$$;

-- 4. Only reading is needed from the browser. All writes go through the server.
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
