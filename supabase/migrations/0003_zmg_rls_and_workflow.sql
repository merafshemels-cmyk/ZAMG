-- ZMG integrity triggers, approval workflow, audit logging and access policies.
-- Requires 0001_profiles_rls.sql and 0002_zmg_core_schema.sql.
--
-- SECURITY LIMITATION (intentional, documented)
-- ZMG is a private family farm app with at most 8 users and no login. The
-- "View as Farmer/Manager/Owner" control is an interface convenience, NOT an
-- authorization boundary. Because the browser uses the publishable anon key,
-- the policies below intentionally allow the anon role to read and write ZMG
-- farm data. The database protects data integrity (constraints, derived
-- values, status transitions, audit trail) but cannot distinguish farmers from
-- owners. Add PIN-based authorization before exposing this database publicly.

-- ---------------------------------------------------------------------------
-- Timestamps
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'farms','profiles','chicken_houses','poultry_batches','daily_reports',
    'daily_flock_records','mortality_records','daily_consumption_records',
    'health_records','weekly_growth_records','financial_transactions',
    'feed_inventory','maintenance_records'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Closing population derived once, in the database
-- ---------------------------------------------------------------------------

create or replace function public.recalculate_flock_closing(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mortality integer;
begin
  select coalesce(sum(mortality_count), 0) into v_mortality
  from public.mortality_records
  where report_id = p_report_id;

  update public.daily_flock_records
  set closing_count = greatest(
        0,
        opening_count + received + transfers_in - sold - transfers_out - v_mortality
      )
  where report_id = p_report_id;
end;
$$;

create or replace function public.on_flock_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recalculate_flock_closing(coalesce(new.report_id, old.report_id));
  return null;
end;
$$;

create or replace function public.on_mortality_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recalculate_flock_closing(coalesce(new.report_id, old.report_id));
  return null;
end;
$$;

drop trigger if exists flock_recalculate_closing on public.daily_flock_records;
create trigger flock_recalculate_closing
after insert or update of opening_count, received, sold, transfers_in, transfers_out
on public.daily_flock_records
for each row execute function public.on_flock_changed();

drop trigger if exists mortality_recalculate_closing on public.mortality_records;
create trigger mortality_recalculate_closing
after insert or update or delete on public.mortality_records
for each row execute function public.on_mortality_changed();

-- ---------------------------------------------------------------------------
-- Approved history is append-only
-- ---------------------------------------------------------------------------

create or replace function public.prevent_approved_report_overwrite()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'approved'
     and coalesce(current_setting('zmg.allow_history_write', true), '') <> 'on' then
    raise exception
      'Approved report % is historical. Record a correction instead of overwriting it.',
      old.id
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists daily_reports_protect_approved on public.daily_reports;
create trigger daily_reports_protect_approved
before update on public.daily_reports
for each row execute function public.prevent_approved_report_overwrite();

-- ---------------------------------------------------------------------------
-- Audit helper (operator name, never auth.uid())
-- ---------------------------------------------------------------------------

create or replace function public.log_audit_event(
  p_farm_id uuid,
  p_actor_name text,
  p_actor_role public.app_role,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb default '{}'::jsonb,
  p_is_historical boolean default false,
  p_source_reference text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (
    farm_id, actor_name, actor_role, action, entity_type, entity_id,
    details, is_historical, source_reference
  )
  values (
    p_farm_id, coalesce(nullif(trim(p_actor_name), ''), 'Unknown operator'),
    p_actor_role, p_action, p_entity_type, p_entity_id,
    coalesce(p_details, '{}'::jsonb), p_is_historical, p_source_reference
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Approval workflow (atomic, server-side)
-- ---------------------------------------------------------------------------

create or replace function public.apply_report_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_farm uuid;
  v_farmer_name text;
begin
  if nullif(trim(coalesce(new.reviewer_name, '')), '') is null then
    raise exception 'A reviewer name is required for approval decisions';
  end if;

  if new.decision = 'rejected' and nullif(trim(coalesce(new.reason, '')), '') is null then
    raise exception 'A rejection reason is required';
  end if;

  if new.report_kind = 'daily' then
    select status, farm_id, farmer_name into v_status, v_farm, v_farmer_name
    from public.daily_reports where id = new.daily_report_id for update;
    if not found then raise exception 'Daily report not found'; end if;
    if v_farm <> new.farm_id then raise exception 'Farm mismatch'; end if;
    if v_status <> 'pending' then raise exception 'Only pending reports can be reviewed'; end if;

    update public.daily_reports
    set status = new.decision,
        reviewed_at = new.reviewed_at,
        reviewed_by = new.reviewer_id,
        reviewed_by_name = new.reviewer_name,
        rejection_reason = case when new.decision = 'rejected' then new.reason else null end
    where id = new.daily_report_id;

    perform public.log_audit_event(
      new.farm_id, new.reviewer_name, 'manager',
      'daily_report_' || new.decision, 'daily_report', new.daily_report_id,
      jsonb_build_object('reason', new.reason, 'farmer_name', v_farmer_name)
    );
  elsif new.report_kind = 'weekly' then
    select status, farm_id, farmer_name into v_status, v_farm, v_farmer_name
    from public.weekly_growth_records where id = new.weekly_growth_record_id for update;
    if not found then raise exception 'Weekly growth record not found'; end if;
    if v_farm <> new.farm_id then raise exception 'Farm mismatch'; end if;
    if v_status <> 'pending' then raise exception 'Only pending reports can be reviewed'; end if;

    update public.weekly_growth_records
    set status = new.decision,
        reviewed_at = new.reviewed_at,
        reviewed_by = new.reviewer_id,
        reviewed_by_name = new.reviewer_name,
        rejection_reason = case when new.decision = 'rejected' then new.reason else null end
    where id = new.weekly_growth_record_id;

    perform public.log_audit_event(
      new.farm_id, new.reviewer_name, 'manager',
      'weekly_growth_' || new.decision, 'weekly_growth_record', new.weekly_growth_record_id,
      jsonb_build_object('reason', new.reason, 'farmer_name', v_farmer_name)
    );
  else
    raise exception 'Unsupported report kind';
  end if;

  return new;
end;
$$;

drop trigger if exists report_approvals_apply on public.report_approvals;
create trigger report_approvals_apply
before insert on public.report_approvals
for each row execute function public.apply_report_approval();

-- ---------------------------------------------------------------------------
-- Atomic write functions called by the app
-- ---------------------------------------------------------------------------

create or replace function public.create_daily_report(
  p_farm_id uuid,
  p_chicken_house_id uuid,
  p_poultry_batch_id uuid,
  p_actor_name text,
  p_actor_role public.app_role,
  p_record_date date,
  p_record_date_original text,
  p_record_date_calendar text,
  p_production_day integer,
  p_bird_age_days integer,
  p_opening_count integer,
  p_received integer,
  p_mortality integer,
  p_sold integer,
  p_feed_type text,
  p_feed_received numeric,
  p_feed_consumed numeric,
  p_remaining_stock numeric,
  p_observation text,
  p_action_taken text,
  p_consumption_type text,
  p_measurement text,
  p_quantity numeric
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_id uuid := gen_random_uuid();
begin
  if nullif(trim(coalesce(p_actor_name, '')), '') is null then
    raise exception 'Enter an operator name before saving records';
  end if;
  if nullif(trim(coalesce(p_record_date_original, '')), '') is null then
    raise exception 'A recording date is required';
  end if;
  if p_opening_count < 0 or p_received < 0 or p_mortality < 0 or p_sold < 0 then
    raise exception 'Counts cannot be negative';
  end if;
  if p_opening_count + p_received - p_mortality - p_sold < 0 then
    raise exception 'Closing population cannot be negative';
  end if;
  if exists (
    select 1 from public.daily_reports
    where poultry_batch_id = p_poultry_batch_id
      and (
        (p_record_date is not null and record_date = p_record_date)
        or (p_record_date is null and record_date_original = p_record_date_original)
      )
  ) then
    raise exception 'A report already exists for this batch and date';
  end if;

  insert into public.daily_reports (
    id, farm_id, chicken_house_id, poultry_batch_id, farmer_id, farmer_name,
    record_date, record_date_original, record_date_calendar, production_day,
    bird_age_days, status, population_is_derived, is_historical, source_reference
  ) values (
    v_report_id, p_farm_id, p_chicken_house_id, p_poultry_batch_id, null,
    trim(p_actor_name), p_record_date, trim(p_record_date_original),
    p_record_date_calendar, p_production_day, p_bird_age_days, 'draft', true,
    false, 'Farmer entry'
  );

  insert into public.daily_flock_records (
    id, report_id, opening_count, received, sold, transfers_in, transfers_out, closing_count
  ) values (
    gen_random_uuid(), v_report_id, p_opening_count, p_received, p_sold, 0, 0,
    p_opening_count + p_received - p_mortality - p_sold
  );

  insert into public.mortality_records (id, report_id, mortality_count, cause)
  values (gen_random_uuid(), v_report_id, p_mortality, 'Not observed');

  insert into public.daily_consumption_records (
    id, report_id, feed_type, feed_type_original, unit_label, received_kg,
    consumed_kg, remaining_stock_kg
  ) values (
    gen_random_uuid(), v_report_id, coalesce(nullif(trim(p_feed_type), ''), 'Feed'),
    p_feed_type, 'kg', p_feed_received, p_feed_consumed, p_remaining_stock
  );

  insert into public.health_records (
    id, report_id, consumption_type, measurement, quantity, observation, action_taken
  ) values (
    gen_random_uuid(), v_report_id, p_consumption_type, p_measurement, p_quantity,
    coalesce(nullif(trim(p_observation), ''), 'No health observation recorded'),
    coalesce(nullif(trim(p_action_taken), ''), 'No action recorded')
  );

  perform public.log_audit_event(
    p_farm_id, p_actor_name, p_actor_role, 'daily_report_created',
    'daily_report', v_report_id,
    jsonb_build_object('date', p_record_date_original, 'farmer_name', p_actor_name)
  );

  return v_report_id;
end;
$$;

create or replace function public.update_daily_report_details(
  p_report_id uuid,
  p_farm_id uuid,
  p_actor_name text,
  p_actor_role public.app_role,
  p_opening_count integer,
  p_received integer,
  p_sold integer,
  p_mortality integer,
  p_mortality_age_band text,
  p_mortality_cause text,
  p_feed_type text,
  p_feed_consumed numeric,
  p_remaining_stock numeric,
  p_observation text,
  p_action_taken text,
  p_consumption_type text,
  p_measurement text,
  p_quantity numeric,
  p_record_date date default null,
  p_record_date_original text default null,
  p_record_date_calendar text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_report_farm uuid;
  v_closing integer;
begin
  select d.status, d.farm_id, f.closing_count
  into v_status, v_report_farm, v_closing
  from public.daily_reports d
  left join public.daily_flock_records f on f.report_id = d.id
  where d.id = p_report_id
  for update of d;

  if not found then
    raise exception 'Daily report not found';
  end if;
  if v_report_farm <> p_farm_id then
    raise exception 'Farm mismatch';
  end if;
  if v_status = 'approved' and coalesce(current_setting('zmg.allow_history_write', true), '') <> 'on' then
    raise exception 'Approved history is read-only. Record a correction instead.';
  end if;

  v_closing := p_opening_count + p_received - p_mortality - p_sold;
  if v_closing < 0 then
    raise exception 'Closing population cannot be negative';
  end if;

  update public.daily_reports
  set farmer_name = coalesce(nullif(trim(p_actor_name), ''), farmer_name),
      record_date = coalesce(p_record_date, record_date),
      record_date_original =
        coalesce(nullif(trim(p_record_date_original), ''), record_date_original),
      record_date_calendar =
        coalesce(nullif(trim(p_record_date_calendar), ''), record_date_calendar),
      status = 'pending',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null,
      reviewed_by_name = null,
      rejection_reason = null
  where id = p_report_id;

  update public.daily_flock_records
  set opening_count = p_opening_count,
      received = p_received,
      sold = p_sold
  where report_id = p_report_id;

  update public.mortality_records
  set mortality_count = p_mortality,
      age_band = coalesce(nullif(trim(p_mortality_age_band), ''), age_band),
      cause = coalesce(nullif(trim(p_mortality_cause), ''), cause)
  where report_id = p_report_id;

  update public.daily_consumption_records
  set feed_type = coalesce(nullif(trim(p_feed_type), ''), feed_type),
      consumed_kg = p_feed_consumed,
      remaining_stock_kg = p_remaining_stock
  where report_id = p_report_id;

  update public.health_records
  set consumption_type = coalesce(nullif(trim(p_consumption_type), ''), consumption_type),
      measurement = coalesce(nullif(trim(p_measurement), ''), measurement),
      quantity = p_quantity,
      observation = coalesce(nullif(trim(p_observation), ''), observation),
      action_taken = coalesce(nullif(trim(p_action_taken), ''), action_taken)
  where report_id = p_report_id;

  perform public.log_audit_event(
    p_farm_id, p_actor_name, p_actor_role, 'daily_report_resubmitted',
    'daily_report', p_report_id,
    jsonb_build_object(
      'closing_count', v_closing,
      'farmer_name', p_actor_name,
      'record_date', p_record_date_original
    )
  );
end;
$$;

create or replace function public.create_weekly_growth_record(
  p_farm_id uuid,
  p_chicken_house_id uuid,
  p_poultry_batch_id uuid,
  p_actor_name text,
  p_actor_role public.app_role,
  p_record_date date,
  p_record_date_original text,
  p_record_date_calendar text,
  p_average_weight numeric,
  p_weight_unit text,
  p_sample_count integer,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := gen_random_uuid();
  v_week integer;
begin
  if nullif(trim(coalesce(p_actor_name, '')), '') is null then
    raise exception 'Enter an operator name before saving weekly checks';
  end if;
  select coalesce(max(week_number), 0) + 1 into v_week
  from public.weekly_growth_records
  where poultry_batch_id = p_poultry_batch_id;

  insert into public.weekly_growth_records (
    id, farm_id, chicken_house_id, poultry_batch_id, farmer_id, farmer_name,
    week_number, record_date, record_date_original, record_date_calendar,
    average_weight, weight_unit, sample_count, notes, status, source_reference
  ) values (
    v_id, p_farm_id, p_chicken_house_id, p_poultry_batch_id, null,
    trim(p_actor_name), v_week, p_record_date, trim(p_record_date_original),
    p_record_date_calendar, p_average_weight, p_weight_unit, p_sample_count,
    coalesce(p_notes, ''), 'draft', 'Farmer entry'
  );

  perform public.log_audit_event(
    p_farm_id, p_actor_name, p_actor_role, 'weekly_growth_created',
    'weekly_growth_record', v_id,
    jsonb_build_object('week', v_week, 'farmer_name', p_actor_name)
  );

  return v_id;
end;
$$;

create or replace function public.update_weekly_growth_record(
  p_report_id uuid,
  p_farm_id uuid,
  p_actor_name text,
  p_actor_role public.app_role,
  p_week_number integer,
  p_record_date date,
  p_record_date_original text,
  p_record_date_calendar text,
  p_average_weight numeric,
  p_weight_unit text,
  p_sample_count integer,
  p_photo_url text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_report_farm uuid;
  v_batch_id uuid;
begin
  select status, farm_id, poultry_batch_id
  into v_status, v_report_farm, v_batch_id
  from public.weekly_growth_records
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Weekly growth record not found';
  end if;
  if v_report_farm <> p_farm_id then
    raise exception 'Farm mismatch';
  end if;
  if v_status = 'approved' and coalesce(current_setting('zmg.allow_history_write', true), '') <> 'on' then
    raise exception 'Approved history is read-only. Record a correction instead.';
  end if;
  if exists (
    select 1 from public.weekly_growth_records
    where poultry_batch_id = v_batch_id
      and week_number = p_week_number
      and id <> p_report_id
  ) then
    raise exception 'Week % already exists for this batch', p_week_number;
  end if;

  update public.weekly_growth_records
  set week_number = p_week_number,
      record_date = p_record_date,
      record_date_original = trim(p_record_date_original),
      record_date_calendar = p_record_date_calendar,
      average_weight = p_average_weight,
      weight_unit = p_weight_unit,
      sample_count = p_sample_count,
      photo_url = p_photo_url,
      notes = coalesce(p_notes, ''),
      farmer_name = coalesce(nullif(trim(p_actor_name), ''), farmer_name),
      status = 'pending',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null,
      reviewed_by_name = null,
      rejection_reason = null
  where id = p_report_id;

  perform public.log_audit_event(
    p_farm_id, p_actor_name, p_actor_role, 'weekly_growth_resubmitted',
    'weekly_growth_record', p_report_id,
    jsonb_build_object('week', p_week_number, 'farmer_name', p_actor_name)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Access: enable RLS with permissive ZMG app policies
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'farms','profiles','chicken_houses','poultry_batches','daily_reports',
    'daily_flock_records','mortality_records','daily_consumption_records',
    'health_records','weekly_growth_records','financial_transactions',
    'feed_inventory','maintenance_records','report_approvals','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Audit logs are append-only: readable, inserted by the security-definer
-- helper above, never updated or deleted through the API.
drop policy if exists zmg_audit_read on public.audit_logs;
create policy zmg_audit_read on public.audit_logs
for select to anon, authenticated using (true);

do $$
declare
  t text;
begin
  foreach t in array array[
    'farms','profiles','chicken_houses','poultry_batches','daily_reports',
    'daily_flock_records','mortality_records','daily_consumption_records',
    'health_records','weekly_growth_records','financial_transactions',
    'feed_inventory','maintenance_records','report_approvals'
  ] loop
    execute format('drop policy if exists zmg_app_access on public.%I', t);
    execute format('drop policy if exists zmg_app_select on public.%I', t);
    execute format('drop policy if exists zmg_app_insert on public.%I', t);
    execute format('drop policy if exists zmg_app_update on public.%I', t);
    execute format(
      'create policy zmg_app_select on public.%I for select to anon, authenticated using (true)',
      t
    );
    execute format(
      'create policy zmg_app_insert on public.%I for insert to anon, authenticated with check (true)',
      t
    );
    execute format(
      'create policy zmg_app_update on public.%I for update to anon, authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;

grant usage on schema public to anon, authenticated;
grant select, insert, update on all tables in schema public to anon, authenticated;
revoke delete on all tables in schema public from anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime (selective) — ignore if the publication is unavailable
-- ---------------------------------------------------------------------------

do $$
begin
  begin alter publication supabase_realtime add table public.daily_reports; exception when others then null; end;
  begin alter publication supabase_realtime add table public.weekly_growth_records; exception when others then null; end;
  begin alter publication supabase_realtime add table public.report_approvals; exception when others then null; end;
  begin alter publication supabase_realtime add table public.audit_logs; exception when others then null; end;
  begin alter publication supabase_realtime add table public.feed_inventory; exception when others then null; end;
end $$;
