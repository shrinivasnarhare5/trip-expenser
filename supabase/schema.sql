-- Trip Expenser — Supabase schema (v1, Trip Code sync)
-- Run this once in your Supabase project: SQL Editor → New query → paste → Run.
-- See SUPABASE_SETUP.md for the full walkthrough.

create table if not exists public.trips (
  id         text primary key,
  code       text unique not null,
  name       text,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.trips enable row level security;

-- No-login design: the secret Trip Code is the credential.
-- Anyone who knows a trip's code (or id) can read/write that trip,
-- so treat codes like passwords and don't share them publicly.
drop policy if exists "trips anon read"  on public.trips;
drop policy if exists "trips anon write" on public.trips;
drop policy if exists "trips auth read"  on public.trips;
drop policy if exists "trips auth write" on public.trips;

create policy "trips anon read"
  on public.trips for select
  to anon
  using (true);

create policy "trips anon write"
  on public.trips for all
  to anon
  using (true)
  with check (true);

create policy "trips auth read"
  on public.trips for select
  to authenticated
  using (true);

create policy "trips auth write"
  on public.trips for all
  to authenticated
  using (true)
  with check (true);

-- Enable Realtime so other devices receive live updates.
do $$
begin
  alter publication supabase_realtime add table public.trips;
exception
  when duplicate_object then null;
  when others then null;
end $$;
