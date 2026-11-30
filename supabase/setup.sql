-- Holidays Factory Supabase setup
-- Run this in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.enquiries (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  phone text,
  destination text,
  month text,
  travelers integer,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.subscribers (
  id bigint generated always as identity primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);

grant usage on schema public to anon;
grant select, insert on public.enquiries to anon;
grant select, insert on public.subscribers to anon;
grant usage, select on sequence public.enquiries_id_seq to anon;
grant usage, select on sequence public.subscribers_id_seq to anon;

alter table public.enquiries enable row level security;
alter table public.subscribers enable row level security;

-- Allow public website form submissions (anon key).
drop policy if exists "public insert enquiries" on public.enquiries;
create policy "public insert enquiries" on public.enquiries
  for insert to anon with check (true);

drop policy if exists "public insert subscribers" on public.subscribers;
create policy "public insert subscribers" on public.subscribers
  for insert to anon with check (true);

-- Allow admin dashboard reads with anon key.
-- For stricter security, remove these SELECT policies and use a server-side backend/service role.
drop policy if exists "public read enquiries" on public.enquiries;
create policy "public read enquiries" on public.enquiries
  for select to anon using (true);

drop policy if exists "public read subscribers" on public.subscribers;
create policy "public read subscribers" on public.subscribers
  for select to anon using (true);

-- Booking requests (bookings.html form -> POST /api/bookings OR /rest/v1/bookings).
create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  name text,
  email text,
  phone text,
  currency text default 'INR',
  "tripType" text default 'single',
  transport text default 'flight',
  departure text,
  arrival text,
  adults integer default 2,
  children integer default 0,
  seniors integer default 0,
  stops jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

grant select, insert on public.bookings to anon;
grant usage, select on sequence public.bookings_id_seq to anon;
alter table public.bookings enable row level security;

drop policy if exists "public insert bookings" on public.bookings;
create policy "public insert bookings" on public.bookings
  for insert to anon with check (true);

drop policy if exists "public read bookings" on public.bookings;
create policy "public read bookings" on public.bookings
  for select to anon using (true);
