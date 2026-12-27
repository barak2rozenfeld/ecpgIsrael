-- 1.20.0, part 2. Run only after 1.20.0 is deployed.
-- A payment alone no longer lets an account be created: without this, anyone
-- who knows a paying email could register it with their own password. The new
-- signup verifies the inbox by code first.

create or replace function public.email_may_create_account(p_email text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  normalized text := lower(trim(coalesce(p_email, '')));
  hold_sub text;
begin
  if normalized = '' then
    return false;
  end if;

  select h.subscription_id
    into hold_sub
  from public.deleted_account_holds h
  where lower(h.email) = normalized
  limit 1;

  if hold_sub is not null and exists (
    select 1
    from public.subscriptions s
    where s.subscription_id = hold_sub
      and s.status in ('active', 'trialing', 'past_due')
      and s.price_id = any (public.paid_catalog_price_ids())
  ) then
    return false;
  end if;

  -- Only in the seconds after the server itself asked to create the account,
  -- so the public signup endpoint cannot use someone's verified code.
  if exists (
    select 1
    from public.signup_codes c
    where c.email = normalized
      and c.create_until > now()
  ) then
    return true;
  end if;

  return exists (
    select 1
    from public.org_invites i
    join public.orgs o on o.id = i.org_id
    where lower(i.email) = normalized
      and i.accepted_at is null
      and o.active is distinct from false
  );
end;
$function$;
