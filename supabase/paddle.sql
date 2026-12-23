-- Paddle fulfillment mirror. Safe to re-run.
-- Matches existing public schema: timestamptz, RLS on, service role only.

create table if not exists public.customers (
  customer_id text primary key,
  email text not null,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_email_idx
  on public.customers (lower(email));

create table if not exists public.subscriptions (
  subscription_id text primary key,
  customer_id text not null references public.customers(customer_id),
  status text not null,
  price_id text not null,
  product_id text not null,
  scheduled_change_action text,
  scheduled_change_at timestamptz,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_customer_idx
  on public.subscriptions (customer_id);

alter table public.customers enable row level security;
alter table public.subscriptions enable row level security;

drop trigger if exists customers_touch_updated_at on public.customers;
create trigger customers_touch_updated_at
  before update on public.customers
  for each row execute function public.touch_updated_at();

drop trigger if exists subscriptions_touch_updated_at on public.subscriptions;
create trigger subscriptions_touch_updated_at
  before update on public.subscriptions
  for each row execute function public.touch_updated_at();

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

revoke all on function public.upsert_paddle_customer(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.link_paddle_customer(text, text, text) from public, anon, authenticated;
grant execute on function public.upsert_paddle_customer(text, text, timestamptz) to service_role;
grant execute on function public.link_paddle_customer(text, text, text) to service_role;
