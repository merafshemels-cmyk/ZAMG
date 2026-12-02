-- ZMG foundation: farm, local operator profiles and roles.
-- ZMG intentionally does NOT use Supabase Auth. The app has at most 8 users and
-- uses an app-level "View as" role selector. See docs/DATABASE.md for the
-- security limitation of that choice.
--
-- Requires a fresh ZMG database. Do not apply to unrelated projects.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('farmer', 'manager', 'owner');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Farm
-- ---------------------------------------------------------------------------

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null default '',
  timezone text not null default 'Africa/Addis_Ababa',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Operator profiles (local staff, not auth users)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid references public.farms (id) on delete set null,
  full_name text not null default '',
  role public.app_role not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_check check (nullif(trim(full_name), '') is not null)
);

create index if not exists profiles_farm_id_idx on public.profiles (farm_id);
create index if not exists profiles_role_idx on public.profiles (role);
