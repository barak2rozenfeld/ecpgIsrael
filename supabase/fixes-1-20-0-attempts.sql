-- 1.20.0, part 1b. Only adds. Safe to run while the previous version is live.

-- Set by the server just before it creates an account, and gone right after.
alter table public.signup_codes add column if not exists create_until timestamptz;

-- One guess is taken and counted in the same statement, so parallel requests
-- cannot share a count. No row means there is no code, or no guesses are left.
create or replace function public.consume_signup_attempt(p_email text, p_max integer)
returns table (code_hash text, expires_at timestamptz, verified_at timestamptz)
language sql
    10|security definer
set search_path to 'public'
as $function$
  update public.signup_codes c
     set attempts = c.attempts + 1
   where c.email = p_email and c.attempts < p_max
  returning c.code_hash, c.expires_at, c.verified_at;
$function$;

revoke all on function public.consume_signup_attempt(text, integer) from public, anon, authenticated;
    20|grant execute on function public.consume_signup_attempt(text, integer) to service_role;
