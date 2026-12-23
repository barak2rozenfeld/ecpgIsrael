-- Go-live fixes: report org binding, deleted-account holds, and function grants.
-- Safe to re-run.

alter table public.reports
  add column if not exists org_id uuid references public.orgs(id) on delete set null;

create index if not exists reports_org_created_idx
  on public.reports (org_id, created_at desc);

update public.reports r
set org_id = p.org_id
from public.profiles p
where r.user_id = p.id
  and r.org_id is null
  and p.org_id is not null;

create table if not exists public.deleted_account_holds (
  email text primary key,
  customer_id text,
  subscription_id text,
  deleted_at timestamptz not null default now()
);

alter table public.deleted_account_holds enable row level security;

create or replace function public.find_user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = public, auth
as $$
  select id
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;
$$;

revoke all on function public.find_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.find_user_id_by_email(text) to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_account_delete() from public, anon, authenticated;
revoke execute on function public.log_account_signup() from public, anon, authenticated;
revoke execute on function public.protect_profile_privileged_fields() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
