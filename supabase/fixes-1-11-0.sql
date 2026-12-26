-- Signup consent records for terms, privacy, and optional marketing mail.
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run.

create table if not exists public.legal_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  terms_accepted boolean not null default false,
  privacy_accepted boolean not null default false,
  marketing_opt_in boolean not null default false,
  terms_version text not null,
  privacy_version text not null,
  source text not null default 'signup',
  accepted_at timestamptz not null default now()
);

create index if not exists legal_consents_email_idx
  on public.legal_consents (lower(email));

create index if not exists legal_consents_user_idx
  on public.legal_consents (user_id);

create index if not exists legal_consents_accepted_idx
  on public.legal_consents (accepted_at desc);

alter table public.legal_consents enable row level security;

revoke all on public.legal_consents from anon, authenticated;
