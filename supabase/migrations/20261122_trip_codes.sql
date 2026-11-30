-- Trip start / end with handover codes (lib/tripCodes.js).
-- The renter tells the host the pickup code when they get the car; the host enters it and the trip
-- starts. At return the renter tells the return code; the host enters it and the trip ends.
-- The codes themselves aren't stored (they're derived on the server); only when the trip started
-- and ended. Safe to run more than once. NOT applied yet: run it in the Supabase SQL editor.

alter table public.bookings
  add column if not exists trip_started_at timestamptz,
  add column if not exists trip_ended_at timestamptz;

comment on column public.bookings.trip_started_at is 'Set when the host enters the renter''s pickup code';
comment on column public.bookings.trip_ended_at is 'Set when the host enters the renter''s return code';

-- Host panel (2026-11-28): every code a host enters, so wrong guesses can be limited
-- (5 wrong codes per booking in 10 minutes; /api/dashboard/host/trip-code). Only the server reads and
-- writes it (service role), so row level security is on with no policies.
create table if not exists public.trip_code_attempts (
  id bigint generated always as identity primary key,
  booking_id text not null,
  host_id text,
  kind text not null check (kind in ('pickup', 'return')),
  ok boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists trip_code_attempts_booking_idx
  on public.trip_code_attempts (booking_id, created_at desc);

alter table public.trip_code_attempts enable row level security;
