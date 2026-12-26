-- Signup gate: accept every price in the current catalog, including ₪49.
-- Safe to re-run.
--
-- The list lives in one function. When a price is added in src/lib/paddle-access.ts,
-- add it here too, otherwise people who pay the new price cannot open an account.

create or replace function public.paid_catalog_price_ids()
returns text[]
language sql
immutable
set search_path = public
as $$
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
$$;

revoke all on function public.paid_catalog_price_ids() from public, anon, authenticated;
revoke all on function public.email_may_create_account(text) from public, anon, authenticated;
grant execute on function public.paid_catalog_price_ids() to service_role;
grant execute on function public.email_may_create_account(text) to service_role;
