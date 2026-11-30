-- Host panel (2026-11-28): approvals, complaints, payouts and the host's UPI ID, cars hosts add
-- for review, car documents, host referrals, announcements for hosts, and who cancelled a booking.
-- Safe to run more than once. NOT APPLIED YET: needs the owner's go-ahead on the live database.
-- Every table is read and written by the server only (service role), so row level security is on
-- with no policies. Until this runs, the Host panel hides the sections that need it.

-- ── Who cancelled a booking ("Cancelled by the customer / by you / by MM Miles") ──
-- cancelled_by = 'host' also covers a host who refused to hand over the car. Those bookings cost
-- the host 20% of the booking, taken from the next payout, unless the team waives it
-- (host_penalty_waived).
alter table public.bookings
  add column if not exists cancelled_by text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists host_penalty_waived boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_cancelled_by_check') then
    alter table public.bookings
      add constraint bookings_cancelled_by_check check (cancelled_by is null or cancelled_by in ('customer', 'host', 'team'));
  end if;
end $$;

-- ── Approvals: things a host asks the team for ──
--   cancel_booking  cancel a booking. If the booking is cancelled (approved), it's cancelled_by
--                   'host' and 20% of it comes off the next payout; if rejected, the booking stays.
--   no_delivery     can't deliver a home-delivery booking to the customer's address
--   change_address  move the car to a new pickup address
--   maintenance     maintenance on dates the car is already booked (free dates are paused directly)
create table if not exists public.host_requests (
  id bigint generated always as identity primary key,
  host_id text not null,
  kind text not null check (kind in ('cancel_booking', 'no_delivery', 'change_address', 'maintenance', 'go_live')),
  booking_id text,
  vehicle_id text,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  team_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists host_requests_host_idx on public.host_requests (host_id, created_at desc);
-- one open request of a kind per booking
create unique index if not exists host_requests_open_booking_idx
  on public.host_requests (booking_id, kind) where status = 'pending' and booking_id is not null;
-- one open "go live" request per car (the team checks the car, then switches vehicles.available_status on)
create unique index if not exists host_requests_open_go_live_idx
  on public.host_requests (vehicle_id) where status = 'pending' and kind = 'go_live';
alter table public.host_requests enable row level security;

-- ── Complaints about a booking (damage, behaviour, …), with photos ──
create table if not exists public.host_complaints (
  id bigint generated always as identity primary key,
  host_id text not null,
  booking_id text not null,
  vehicle_id text,
  category text not null check (category in ('damage', 'behaviour', 'late_return', 'fuel', 'cleanliness', 'fine', 'other')),
  details text not null,
  photos text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved')),
  team_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists host_complaints_host_idx on public.host_complaints (host_id, created_at desc);
alter table public.host_complaints enable row level security;

-- Complaint photos: a private bucket, read through short-lived signed links
insert into storage.buckets (id, name, public)
values ('host-complaints', 'host-complaints', false)
on conflict (id) do nothing;

-- ── Payouts: each transfer the team makes to a host, and what it covers ──
-- A booking's share is "ready to transfer" once the trip is completed, until a transfer lists it in
-- booking_ids. A booking the host cancelled is listed there too once its 20% has been deducted.
-- Referral bonuses are settled by the transfer that lists them in referral_ids.
create table if not exists public.host_payouts (
  id bigint generated always as identity primary key,
  host_id text not null,
  amount numeric(12, 2) not null,
  reference text,
  booking_ids text[] not null default '{}',
  request_ids bigint[] not null default '{}',
  referral_ids bigint[] not null default '{}',
  note text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists host_payouts_host_idx on public.host_payouts (host_id, paid_at desc);
alter table public.host_payouts enable row level security;

-- ── Where the host is paid: their UPI ID (stored for the team; payouts are made by the team) ──
alter table public.hosts
  add column if not exists upi_id text,
  add column if not exists upi_updated_at timestamptz;

-- ── Cars a host adds from the panel, waiting for the team ──
-- The host sends the details, photos and papers; an admin or manager checks them, sets the price
-- and lists the car (vehicle_id), asks for changes, or turns it down.
create table if not exists public.host_car_submissions (
  id bigint generated always as identity primary key,
  host_id text not null,
  ref uuid not null unique,
  status text not null default 'submitted' check (status in ('submitted', 'in_review', 'changes_needed', 'approved', 'rejected', 'withdrawn')),
  registration_number text not null,
  details jsonb not null default '{}'::jsonb,
  photos text[] not null default '{}',
  doc_photos jsonb not null default '{}'::jsonb,
  team_note text,
  vehicle_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists host_car_submissions_host_idx on public.host_car_submissions (host_id, created_at desc);
alter table public.host_car_submissions enable row level security;

-- Their photos and papers: a private bucket, read through short-lived signed links
insert into storage.buckets (id, name, public)
values ('host-cars', 'host-cars', false)
on conflict (id) do nothing;

-- ── Car documents (RC, insurance, PUC, permit), added by the team; hosts can only view them ──
create table if not exists public.vehicle_documents (
  id bigint generated always as identity primary key,
  vehicle_id text not null,
  kind text not null check (kind in ('rc', 'insurance', 'puc', 'permit', 'fitness')),
  number text,
  valid_until date,
  verified boolean not null default false,
  photo text, -- path in the private "host-cars" bucket (docs/<car id>/…), added by the team
  updated_at timestamptz not null default now(),
  unique (vehicle_id, kind)
);
alter table public.vehicle_documents add column if not exists photo text;
alter table public.vehicle_documents enable row level security;

-- ── Host referrals: ₹500 in the next payout once the referred host's car finishes its first trip ──
alter table public.hosts add column if not exists referral_code text;
create unique index if not exists hosts_referral_code_idx on public.hosts (referral_code) where referral_code is not null;

create table if not exists public.host_referrals (
  id bigint generated always as identity primary key,
  referrer_host_id text not null,
  referred_host_id text not null unique,
  status text not null default 'joined' check (status in ('joined', 'earned')),
  bonus numeric(10, 2) not null default 500,
  earned_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists host_referrals_referrer_idx on public.host_referrals (referrer_host_id);
alter table public.host_referrals enable row level security;

-- ── Announcements for hosts (the panel shows its own defaults until there are some) ──
create table if not exists public.host_announcements (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  tone text not null default 'info' check (tone in ('info', 'tip', 'important')),
  pinned boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.host_announcements enable row level security;
