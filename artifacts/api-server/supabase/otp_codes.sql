-- OTP storage for the WhatsApp-OTP login flow.
--
-- Run this ONCE in the Supabase SQL Editor for project gtyxjbpbsvzdqfiamnvh
-- before the OTP login feature can work. The website API server inserts and
-- reads from this table using the service-role key. Customers must NEVER be
-- able to read or write it — RLS is enabled with no policies, which blocks
-- the anon/authed roles by default.

create extension if not exists pgcrypto;

create table if not exists public.otp_codes (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null,            -- E.164, always with leading "+"
  code_hash   text not null,            -- sha256(code + server pepper) hex
  expires_at  timestamptz not null,
  attempts    int not null default 0,
  consumed_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists otp_codes_phone_recent_idx
  on public.otp_codes (phone, created_at desc);

create index if not exists otp_codes_active_lookup_idx
  on public.otp_codes (phone, consumed_at, expires_at);

alter table public.otp_codes enable row level security;
-- Intentionally NO policies — only the service-role key can touch this table.

-- Housekeeping: keep the table small by deleting rows that are either
-- already consumed or expired more than 7 days ago. Without this the
-- table grows by one row per OTP request forever, which eventually
-- hurts the per-phone lookup indexes used by routes/otp.ts.
--
-- We schedule it via pg_cron so it runs inside the database with no
-- application involvement. Safe to re-run: the extension + function +
-- schedule are all idempotent.

create extension if not exists pg_cron;

create or replace function public.otp_codes_cleanup()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.otp_codes
  where consumed_at is not null
     or expires_at < now() - interval '7 days';
$$;

-- Unschedule any previous version of the job before re-creating it so
-- this script remains idempotent across re-runs.
do $$
declare
  jobid bigint;
begin
  for jobid in
    select j.jobid from cron.job j where j.jobname = 'otp_codes_cleanup_daily'
  loop
    perform cron.unschedule(jobid);
  end loop;
end
$$;

-- Run daily at 03:17 UTC (off-peak for India traffic).
select cron.schedule(
  'otp_codes_cleanup_daily',
  '17 3 * * *',
  $$select public.otp_codes_cleanup();$$
);
