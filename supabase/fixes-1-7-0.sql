-- Hili usage events. Safe to re-run.
-- Audio is never stored. Only counts and estimated cost are kept.

create table if not exists public.hili_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  report_session_id text,
  audio_seconds numeric not null default 0,
  estimated_cost_agorot integer not null default 0,
  error_code text,
  created_at timestamptz not null default now(),
  constraint hili_usage_events_kind_check check (kind in ('chat', 'transcribe', 'draft'))
);

create index if not exists hili_usage_events_created_idx
  on public.hili_usage_events (created_at desc);

create index if not exists hili_usage_events_user_created_idx
  on public.hili_usage_events (user_id, created_at desc);

create index if not exists hili_usage_events_session_idx
  on public.hili_usage_events (user_id, report_session_id);

alter table public.hili_usage_events enable row level security;

revoke all on public.hili_usage_events from anon, authenticated;
