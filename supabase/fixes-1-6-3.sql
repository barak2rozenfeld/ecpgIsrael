-- Go-live fixes for history writes, signup gate, invite seats, and email lookup.
-- Safe to re-run.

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

-- Reports and saved kindergartens: owners may read. Writes go through the server.
drop policy if exists "reports_all_own" on public.reports;
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select using (auth.uid() = user_id);

drop policy if exists "saved_kindergartens_all_own" on public.saved_kindergartens;
drop policy if exists "saved_kindergartens_select_own" on public.saved_kindergartens;
create policy "saved_kindergartens_select_own" on public.saved_kindergartens
  for select using (auth.uid() = user_id);

revoke insert, update, delete, truncate on public.reports from anon, authenticated;
revoke insert, update, delete, truncate on public.saved_kindergartens from anon, authenticated;
grant select on public.reports to authenticated;
grant select on public.saved_kindergartens to authenticated;

create or replace function public.customer_ids_for_email(p_email text)
returns table(customer_id text)
language sql
security definer
set search_path = public
as $$
  select c.customer_id
  from public.customers c
  where lower(c.email) = lower(trim(p_email));
$$;

create or replace function public.pending_invite_for_email(p_email text)
returns table(id uuid, org_id uuid, email text, role public.member_role)
language sql
security definer
set search_path = public
as $$
  select i.id, i.org_id, i.email, i.role
  from public.org_invites i
  where lower(i.email) = lower(trim(p_email))
    and i.accepted_at is null
  order by i.created_at desc
  limit 1;
$$;

create or replace function public.email_may_create_account(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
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
        and s.price_id in (
          'pri_01mafmrqrje4dhx9kxegaf3tg4',
          'pri_01mafmrr0qxc6rw4385rta9pac',
          'pri_01maftwc86d5avy27xdtt8bptv',
          'pri_01maftwcr6dta4t4whsy6ajtr1'
        )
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
      and s.price_id in (
        'pri_01mafmrqrje4dhx9kxegaf3tg4',
        'pri_01mafmrr0qxc6rw4385rta9pac',
        'pri_01maftwc86d5avy27xdtt8bptv',
        'pri_01maftwcr6dta4t4whsy6ajtr1'
      )
  );
end;
$$;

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
  return new;
end;
$$;

drop trigger if exists on_auth_user_signup_gate on auth.users;
create trigger on_auth_user_signup_gate
  before insert on auth.users
  for each row execute function public.enforce_paid_or_invited_signup();

create or replace function public.accept_org_invite(p_user_id uuid, p_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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

  update public.reports
  set org_id = invite.org_id
  where user_id = p_user_id
    and org_id is null;

  return invite.org_id;
end;
$$;

revoke all on function public.customer_ids_for_email(text) from public, anon, authenticated;
revoke all on function public.pending_invite_for_email(text) from public, anon, authenticated;
revoke all on function public.email_may_create_account(text) from public, anon, authenticated;
revoke all on function public.enforce_paid_or_invited_signup() from public, anon, authenticated;
revoke all on function public.accept_org_invite(uuid, text) from public, anon, authenticated;
grant execute on function public.customer_ids_for_email(text) to service_role;
grant execute on function public.pending_invite_for_email(text) to service_role;
grant execute on function public.email_may_create_account(text) to service_role;
grant execute on function public.accept_org_invite(uuid, text) to service_role;
