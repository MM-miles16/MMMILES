-- Home delivery (2026-11-19)
--
-- Every car can be picked up from the host. "Home delivery" is per car (2026-11-29): the host
-- switches it on or off for each car in the Host panel (vehicles.home_delivery: true / false). A car
-- that hasn't been set (null) follows the host's choice on the registration form
-- (hosts.home_delivery). See lib/delivery.js. The delivery fee (₹500 for the first 5 km, then ₹25 per extra km) is
-- settled between the host and the customer, so online pricing does not change.
-- The customer's choice is saved on the booking (bookings.handover) after payment and shown in the
-- team's booking alert.
--
-- Safe to run more than once. NOT APPLIED YET: needs the owner's go-ahead on the live database.

alter table public.hosts
  add column if not exists home_delivery boolean not null default false;

comment on column public.hosts.home_delivery is
  'Host delivers their cars to the customer (fee paid to the host directly: ₹500 up to 5 km, then ₹25/km).';

alter table public.vehicles
  add column if not exists home_delivery boolean;

comment on column public.vehicles.home_delivery is
  'This car''s home delivery: true delivers, false pickup only, null follows the host (hosts.home_delivery).';

alter table public.bookings
  add column if not exists handover text not null default 'pickup';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_handover_check') then
    alter table public.bookings
      add constraint bookings_handover_check check (handover in ('pickup', 'delivery'));
  end if;
end $$;

comment on column public.bookings.handover is
  'How the customer gets the car: pickup (at the host''s address) or delivery (host brings it).';

-- Documents (car page "Confirm and pay"): verified on DigiLocker, or the host checks the original
-- driving licence and Aadhaar at handover. Saved after payment, shown in the team's booking alert.
alter table public.bookings
  add column if not exists doc_check text not null default 'host';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_doc_check_check') then
    alter table public.bookings
      add constraint bookings_doc_check_check check (doc_check in ('digilocker', 'host'));
  end if;
end $$;

comment on column public.bookings.doc_check is
  'How the customer''s documents are checked: digilocker (verified online) or host (originals at handover).';
