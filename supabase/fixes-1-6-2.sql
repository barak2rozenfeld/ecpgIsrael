-- Go-live access fixes. Safe to re-run.

create or replace function public.upsert_paddle_customer(
  p_customer_id text,
  p_email text,
  p_last_event_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
$$;

create or replace function public.link_paddle_customer(
  p_email text,
  p_customer_id text,
  p_subscription_id text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
$$;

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

create or replace function public.org_member_emails(p_org_id uuid)
returns table(id uuid, email text)
language sql
security definer
set search_path = public, auth
as $$
  select p.id, u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.org_id = p_org_id;
$$;

revoke all on function public.upsert_paddle_customer(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.link_paddle_customer(text, text, text) from public, anon, authenticated;
revoke all on function public.protect_profile_privileged_fields() from public, anon, authenticated;
revoke all on function public.protect_report_org_id() from public, anon, authenticated;
revoke all on function public.org_member_emails(uuid) from public, anon, authenticated;
grant execute on function public.org_member_emails(uuid) to service_role;
