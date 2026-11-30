-- Staff and roles for the Admin panel (2026-11-30). Safe to run more than once.
-- NOT APPLIED YET: run it in the Supabase SQL editor (needs the owner's go-ahead on the live database).
--   staff_roles    a role's name and the Admin panel sections it opens. Admin, Manager and Finance are
--                  built in; the admin can create more. The Admin role always opens every section
--                  (the server ignores its row), and only the Admin role can open Staff.
--   staff_members  people the admin adds: their 10-digit number, name and roles. The owner
--                  (9945686287) is always the admin in the code and isn't stored here.
-- Both are read and written by the server only (service role): row level security on, no policies.

begin;

create table if not exists public.staff_roles (
  key text primary key check (key ~ '^[a-z0-9_]{2,30}$'),
  name text not null,
  sections text[] not null default '{}',
  built_in boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;

insert into public.staff_roles (key, name, sections, built_in) values
  ('admin', 'Admin', '{admin,admin-approvals,admin-transactions,admin-payouts,admin-cars,admin-hosts,admin-users,admin-referrals,admin-docs,admin-staff}', true),
  ('manager', 'Manager', '{admin,admin-approvals,admin-cars,admin-hosts,admin-users,admin-referrals,admin-docs}', true),
  ('finance', 'Finance', '{admin,admin-transactions,admin-payouts}', true)
on conflict (key) do nothing;

create table if not exists public.staff_members (
  id bigint generated always as identity primary key,
  phone text not null unique check (phone ~ '^[6-9][0-9]{9}$'),
  name text not null,
  roles text[] not null default '{}',
  active boolean not null default true,
  added_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.staff_members enable row level security;

commit;
