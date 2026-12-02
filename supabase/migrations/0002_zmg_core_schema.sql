-- ZMG core schema.
-- Requires 0001_profiles_rls.sql. No Supabase Auth dependency anywhere.
--
-- Design notes
-- * UUID primary keys, timestamptz timestamps, numeric money/quantities.
-- * Original farm dates are preserved twice: a nullable real date (only when the
--   source date is unambiguously convertible) and the exact source text plus the
--   calendar it came from. Imported Ethiopian-calendar dates keep record_date
--   NULL and store the original text, so nothing is silently converted.
-- * Historical rows keep their Excel source (file/sheet/row) and a stable
--   source_key so imports are idempotent.
-- * Closing population is derived in the database (see 0003 trigger) so
--   mortality can never be subtracted twice.

-- ---------------------------------------------------------------------------
-- Farm structure
-- ---------------------------------------------------------------------------

create table if not exists public.chicken_houses (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  name text not null,
  capacity_note text not null default '',
  is_active boolean not null default true,
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, name)
);

create table if not exists public.poultry_batches (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid not null references public.chicken_houses (id) on delete restrict,
  name text not null,
  start_date date,
  start_date_original text,
  start_date_calendar text not null default 'unspecified'
    check (start_date_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  initial_count integer check (initial_count is null or initial_count >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chicken_house_id, name)
);

create index if not exists poultry_batches_farm_idx on public.poultry_batches (farm_id);
create index if not exists poultry_batches_house_idx on public.poultry_batches (chicken_house_id);

-- ---------------------------------------------------------------------------
-- Daily report container
-- ---------------------------------------------------------------------------

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid not null references public.chicken_houses (id) on delete restrict,
  poultry_batch_id uuid not null references public.poultry_batches (id) on delete restrict,
  -- Nullable: historical imports have no auth user. farmer_name is the
  -- human-readable operator for every record.
  farmer_id uuid references public.profiles (id) on delete set null,
  farmer_name text not null default '',
  record_date date,
  record_date_original text not null,
  record_date_calendar text not null default 'unspecified'
    check (record_date_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  production_day integer check (production_day is null or production_day > 0),
  bird_age_days integer check (bird_age_days is null or bird_age_days >= 0),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_by_name text,
  rejection_reason text,
  -- True when the database derived closing population from received/mortality.
  population_is_derived boolean not null default false,
  -- Historical source tracking.
  is_historical boolean not null default false,
  source_file text,
  source_sheet text,
  source_row integer,
  source_reference text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_reports_rejection_reason_check check (
    status <> 'rejected' or nullif(trim(coalesce(rejection_reason, '')), '') is not null
  ),
  constraint daily_reports_source_key_check check (
    source_key is null or nullif(trim(source_key), '') is not null
  )
);

create index if not exists daily_reports_farm_idx on public.daily_reports (farm_id);
create index if not exists daily_reports_house_batch_idx on public.daily_reports (chicken_house_id, poultry_batch_id);
create index if not exists daily_reports_status_idx on public.daily_reports (status);
create index if not exists daily_reports_farmer_idx on public.daily_reports (farmer_id);
create index if not exists daily_reports_date_idx on public.daily_reports (record_date desc);
create unique index if not exists daily_reports_source_key_uidx
  on public.daily_reports (source_key) where source_key is not null;

-- One report per batch per reporting period. Gregorian dates use record_date;
-- imported dates with no safe conversion use the preserved original text.
create unique index if not exists daily_reports_batch_date_uidx
  on public.daily_reports (poultry_batch_id, record_date) where record_date is not null;
create unique index if not exists daily_reports_batch_original_date_uidx
  on public.daily_reports (poultry_batch_id, record_date_original) where record_date is null;

-- ---------------------------------------------------------------------------
-- Daily child records (one per report)
-- ---------------------------------------------------------------------------

create table if not exists public.daily_flock_records (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.daily_reports (id) on delete cascade,
  opening_count integer not null check (opening_count >= 0),
  received integer not null default 0 check (received >= 0),
  sold integer not null default 0 check (sold >= 0),
  transfers_in integer not null default 0 check (transfers_in >= 0),
  transfers_out integer not null default 0 check (transfers_out >= 0),
  -- Maintained by the recalculate_flock_closing trigger; clients may send any
  -- provisional value, the database recomputes it from mortality_records.
  closing_count integer not null default 0 check (closing_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daily_flock_report_idx on public.daily_flock_records (report_id);

create table if not exists public.mortality_records (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.daily_reports (id) on delete cascade,
  mortality_count integer not null default 0 check (mortality_count >= 0),
  age_band text,
  cause text,
  remark text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mortality_records_report_idx on public.mortality_records (report_id);

create table if not exists public.daily_consumption_records (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.daily_reports (id) on delete cascade,
  feed_type text not null default '',
  feed_type_original text,
  unit_label text not null default 'kg',
  received_kg numeric(12,2) not null default 0 check (received_kg >= 0),
  consumed_kg numeric(12,2) not null default 0 check (consumed_kg >= 0),
  other_stock_reduction_kg numeric(12,2) not null default 0 check (other_stock_reduction_kg >= 0),
  -- NULL means "not recorded in the source", never "zero stock".
  remaining_stock_kg numeric(12,2) check (remaining_stock_kg is null or remaining_stock_kg >= 0),
  remark text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.daily_reports (id) on delete cascade,
  consumption_type text not null default 'None',
  measurement text not null default 'ml',
  quantity numeric(12,2) not null default 0 check (quantity >= 0),
  -- Free-text source fields for historical medicine entries that are not
  -- numeric (for example "250 ግራም" in 500 litres of water).
  measurement_text text,
  dosage_text text,
  observation text not null default '',
  action_taken text not null default '',
  remark text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Feed inventory (ingredient receipts)
-- ---------------------------------------------------------------------------

create table if not exists public.feed_inventory (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid references public.chicken_houses (id) on delete set null,
  poultry_batch_id uuid references public.poultry_batches (id) on delete set null,
  -- Ingredient / feed name. For historical receipts this is the source name.
  feed_type text not null,
  unit_label text not null default '',
  previous_quantity numeric(14,2) check (previous_quantity is null or previous_quantity >= 0),
  new_quantity numeric(14,2) check (new_quantity is null or new_quantity >= 0),
  total_quantity numeric(14,2) check (total_quantity is null or total_quantity >= 0),
  -- NULL unless the source unit is known to be kilograms. Never invent a
  -- quintal-to-kilogram conversion.
  quantity_kg numeric(14,2) check (quantity_kg is null or quantity_kg >= 0),
  unit_cost_etb numeric(14,2) check (unit_cost_etb is null or unit_cost_etb >= 0),
  receipt_date date,
  receipt_date_original text,
  receipt_date_calendar text not null default 'unspecified'
    check (receipt_date_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  remark text,
  operator_name text not null default '',
  is_historical boolean not null default false,
  source_file text,
  source_sheet text,
  source_row integer,
  source_reference text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists feed_inventory_farm_idx on public.feed_inventory (farm_id);
create index if not exists feed_inventory_date_idx on public.feed_inventory (receipt_date desc);
create unique index if not exists feed_inventory_source_key_uidx
  on public.feed_inventory (source_key) where source_key is not null;

-- ---------------------------------------------------------------------------
-- Maintenance / other tasks
-- ---------------------------------------------------------------------------

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid references public.chicken_houses (id) on delete set null,
  category text not null default 'other' check (category in ('feed_machine', 'other')),
  item_number text not null default '',
  description text not null,
  performed_on date,
  performed_on_original text,
  performed_on_calendar text not null default 'unspecified'
    check (performed_on_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  remark text,
  operator_name text not null default '',
  is_historical boolean not null default false,
  source_file text,
  source_sheet text,
  source_row integer,
  source_reference text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists maintenance_records_farm_idx on public.maintenance_records (farm_id);
create unique index if not exists maintenance_records_source_key_uidx
  on public.maintenance_records (source_key) where source_key is not null;

-- ---------------------------------------------------------------------------
-- Weekly growth / audit
-- ---------------------------------------------------------------------------

create table if not exists public.weekly_growth_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid not null references public.chicken_houses (id) on delete restrict,
  poultry_batch_id uuid not null references public.poultry_batches (id) on delete restrict,
  farmer_id uuid references public.profiles (id) on delete set null,
  farmer_name text not null default '',
  week_number integer not null check (week_number > 0),
  record_date date,
  record_date_original text not null,
  record_date_calendar text not null default 'unspecified'
    check (record_date_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  average_weight numeric(12,2) not null check (average_weight >= 0),
  weight_unit text not null default 'g' check (weight_unit in ('g', 'kg')),
  sample_count integer not null check (sample_count > 0),
  photo_url text,
  notes text not null default '',
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_by_name text,
  rejection_reason text,
  is_historical boolean not null default false,
  source_file text,
  source_sheet text,
  source_row integer,
  source_reference text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weekly_growth_rejection_reason_check check (
    status <> 'rejected' or nullif(trim(coalesce(rejection_reason, '')), '') is not null
  )
);

create index if not exists weekly_growth_farm_idx on public.weekly_growth_records (farm_id);
create index if not exists weekly_growth_house_batch_idx on public.weekly_growth_records (chicken_house_id, poultry_batch_id);
create index if not exists weekly_growth_status_idx on public.weekly_growth_records (status);
create unique index if not exists weekly_growth_batch_week_uidx
  on public.weekly_growth_records (poultry_batch_id, week_number);
create unique index if not exists weekly_growth_source_key_uidx
  on public.weekly_growth_records (source_key) where source_key is not null;

-- ---------------------------------------------------------------------------
-- Finance
-- ---------------------------------------------------------------------------

create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  chicken_house_id uuid references public.chicken_houses (id) on delete set null,
  poultry_batch_id uuid references public.poultry_batches (id) on delete set null,
  transaction_date date,
  transaction_date_original text not null,
  transaction_date_calendar text not null default 'unspecified'
    check (transaction_date_calendar in ('ethiopian', 'gregorian', 'unspecified')),
  kind text not null check (kind in ('income', 'expense')),
  category text not null check (category in ('sales', 'feed', 'medicine', 'other')),
  description text not null default '',
  amount_etb numeric(14,2) not null check (amount_etb >= 0),
  operator_name text not null default '',
  is_historical boolean not null default false,
  source_file text,
  source_sheet text,
  source_row integer,
  source_reference text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists financial_transactions_farm_idx on public.financial_transactions (farm_id);
create index if not exists financial_transactions_date_idx on public.financial_transactions (transaction_date desc);
create unique index if not exists financial_transactions_source_key_uidx
  on public.financial_transactions (source_key) where source_key is not null;

-- ---------------------------------------------------------------------------
-- Approvals / audit
-- ---------------------------------------------------------------------------

create table if not exists public.report_approvals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  report_kind text not null check (report_kind in ('daily', 'weekly')),
  daily_report_id uuid references public.daily_reports (id) on delete cascade,
  weekly_growth_record_id uuid references public.weekly_growth_records (id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected')),
  reason text,
  -- reviewer_id is optional because ZMG has no auth users; reviewer_name is
  -- always recorded from the selected operator.
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewer_name text not null default '',
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint report_approvals_target_check check (
    (report_kind = 'daily' and daily_report_id is not null and weekly_growth_record_id is null)
    or (report_kind = 'weekly' and weekly_growth_record_id is not null and daily_report_id is null)
  ),
  constraint report_approvals_reason_check check (
    decision <> 'rejected' or nullif(trim(coalesce(reason, '')), '') is not null
  ),
  constraint report_approvals_reviewer_check check (
    nullif(trim(reviewer_name), '') is not null
  )
);

create index if not exists report_approvals_farm_idx on public.report_approvals (farm_id);
create index if not exists report_approvals_daily_idx on public.report_approvals (daily_report_id);
create index if not exists report_approvals_weekly_idx on public.report_approvals (weekly_growth_record_id);
create index if not exists report_approvals_reviewed_idx on public.report_approvals (reviewed_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid references public.farms (id) on delete cascade,
  -- Identity is the selected operator name, not auth.uid().
  actor_name text not null default '',
  actor_role public.app_role,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  is_historical boolean not null default false,
  source_reference text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_farm_idx on public.audit_logs (farm_id);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
