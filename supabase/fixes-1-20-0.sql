-- 1.20.0, part 1. Safe to run while the previous version is still live.
-- Run fixes-1-20-0-after-deploy.sql only after 1.20.0 is deployed.

-- Email codes that prove control of an inbox before an account is created.
-- Only the server (service role) reads or writes this table.
create table if not exists public.signup_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.signup_codes enable row level security;
revoke all on public.signup_codes from anon, authenticated;

-- Account deletion sets user_id to null. The earlier check forbade that for a
-- signup signature, so deleting such an account failed. The record stays with
-- its email, like the consent record.
alter table public.legal_signatures
  drop constraint if exists legal_signatures_identity_check;
alter table public.legal_signatures
  add constraint legal_signatures_identity_check check (
    (source = 'signup' and (user_id is not null or email is not null))
    or (source = 'checkout' and transaction_id is not null)
  );

-- An email that was just verified by code may create an account.
create or replace function public.email_may_create_account(p_email text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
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
    from public.signup_codes c
    where c.email = normalized
      and c.verified_at > now() - interval '1 hour'
  ) then
    return true;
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
$function$;
