-- CRM contact fields: optional phone on profiles, and admin-only CRM notes.
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run.

alter table public.profiles
  add column if not exists phone text;

create table if not exists public.crm_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null default 'auto' check (kind in ('auto', 'tester', 'real', 'internal')),
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.crm_contacts enable row level security;

revoke all on public.crm_contacts from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
