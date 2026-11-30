-- Run this file in Supabase Dashboard → SQL Editor → New query → Run.
-- The Express backend uses SUPABASE_SECRET_KEY. Do not expose it to the browser.

create extension if not exists pgcrypto;

create table if not exists public.showings (
  id uuid primary key default gen_random_uuid(),
  property_address text not null check (char_length(trim(property_address)) between 5 and 240),
  city text not null check (city in ('Brampton', 'Mississauga', 'Toronto', 'Vaughan', 'Oakville', 'Milton')),
  showing_date date not null,
  slot_start time not null,
  slot_end time not null,
  agent_name text not null check (char_length(trim(agent_name)) between 2 and 100),
  created_at timestamptz not null default now(),
  constraint showings_two_hour_slot check (
    (slot_start = time '10:00' and slot_end = time '12:00') or
    (slot_start = time '12:00' and slot_end = time '14:00') or
    (slot_start = time '14:00' and slot_end = time '16:00') or
    (slot_start = time '16:00' and slot_end = time '18:00')
  )
);

create index if not exists showings_upcoming_date_slot_idx
  on public.showings (showing_date asc, slot_start asc);

create table if not exists public.weather_cache (
  id uuid primary key default gen_random_uuid(),
  city text not null check (city in ('Brampton', 'Mississauga', 'Toronto', 'Vaughan', 'Oakville', 'Milton')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  forecast_date date not null,
  forecast_json jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint weather_cache_city_date_unique unique (city, forecast_date),
  constraint weather_cache_expiry_after_fetch check (expires_at > fetched_at)
);

create index if not exists weather_cache_city_expiry_idx
  on public.weather_cache (city, expires_at desc);

alter table public.showings enable row level security;
alter table public.weather_cache enable row level security;

drop policy if exists "Backend service role manages showings" on public.showings;
create policy "Backend service role manages showings"
  on public.showings for all to service_role
  using (true) with check (true);
drop policy if exists "Backend service role manages weather cache" on public.weather_cache;
create policy "Backend service role manages weather cache"
  on public.weather_cache for all to service_role
  using (true) with check (true);

-- Public/anon clients have no direct table access. The trusted Express backend
-- connects with SUPABASE_SECRET_KEY, which is never sent to the frontend.
revoke all on table public.showings, public.weather_cache from public, anon, authenticated;
grant all on table public.showings, public.weather_cache to service_role;
grant usage on schema public to service_role;
