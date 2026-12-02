# ZMG Poultry Records — Database Guide

## Scope and safety

The default app mode is **local workbook mode** (`VITE_DATA_SOURCE=excel`). It reads `src/data/workbookSnapshot.ts`, generated from the supplied Excel workbook, and never queries Supabase. This is why the app can show real farm records before `public.farms` exists in any Supabase project.

The optional persistence mode uses one Supabase Postgres database for one farm (at most 8 users). There is deliberately **no Supabase Auth**: no sign-in screen, no password, no `auth.uid()` dependency, and no auth-based routing. The top-bar “View as Farmer / Manager / Owner” selector is a UI convenience only. It is **not** an authorization boundary.

> **Security limitation:** in Supabase mode the browser uses the publishable anon key. The RLS policies in `0003_zmg_rls_and_workflow.sql` intentionally allow `anon, authenticated` to read and write ZMG tables. The database protects integrity (constraints, atomic workflows, audit trail), not identity. Add a PIN/login or edge authorization before exposing the project publicly.

Never apply these migrations to an unrelated Supabase project. The current MCP session may be scoped to a different project; use the Supabase SQL editor/CLI for the ZMG project referenced by `VITE_SUPABASE_URL` **after** setting `VITE_DATA_SOURCE=supabase`.

## Apply order

Only needed for Supabase mode. Run these in the ZMG project's SQL editor, in order:

1. `supabase/migrations/0001_profiles_rls.sql`
2. `supabase/migrations/0002_zmg_core_schema.sql`
3. `supabase/migrations/0003_zmg_rls_and_workflow.sql`
4. `supabase/imports/import_1.sql` (historical data; see below)

All migrations are idempotent where practical (`create table if not exists`, `create or replace`, guarded policies/triggers). The import is safe to re-run.

## Schema overview

### Core identity

- `farms` — the single farm record.
- `profiles` — local, named staff members. `role` is `farmer | manager | owner`. These are **not** Supabase auth users.

### Farm structure

- `chicken_houses` — sheds/blocks. Unique per `(farm_id, name)`; stores `source_reference`.
- `poultry_batches` — production batches belonging to a house. Unique per `(chicken_house_id, name)`; stores original start-date text and calendar.

### Daily records

- `daily_reports` — one report per batch per date; status `draft | pending | approved | rejected`; operator name, date/calendar, source provenance, approval fields.
- `daily_flock_records` — opening count, received, sold, transfers, and derived closing count (one per report).
- `mortality_records` — mortality count, age band, cause, remark (one per report).
- `daily_consumption_records` — feed type, source unit, received/consumed/stock quantities (one per report).
- `health_records` — vitamin/medicine consumption, observation, action, and free-text source dosage fields (one per report).

Closing population is recalculated by a database trigger:

`closing = opening + received + transfers_in - sold - transfers_out - mortality`

Clients never own that calculation, so mortality cannot be subtracted twice.

### Separate workflows and history

- `weekly_growth_records` — week number, weight, sample count, photo URL, notes, review status. Unique per batch and week.
- `report_approvals` — append-only decision requests. A `before insert` trigger validates the pending state, applies the decision, and writes audit events.
- `audit_logs` — append-only action log keyed to the selected operator name, never `auth.uid()`.
- `feed_inventory` — ingredient/feed receipts with original units and source.
- `maintenance_records` — feed-machine and other tasks from the source workbook.
- `financial_transactions` — available for future money records. The supplied workbook has **no** financial amounts, so the import creates no rows here.

## Dates, units and provenance

- Ethiopian-calendar dates are stored as the exact original text in `*_date_original`, with `*_date_calendar = 'ethiopian'` and `record_date = NULL`. No unsafe Gregorian conversion is performed.
- Gregorian ISO dates set both `record_date` and the original text.
- `quantity_kg` is populated only when the source unit is unambiguously kg. Quintals (`ኩ/ል`) remain in `total_quantity` with `quantity_kg = NULL`; no conversion is invented.
- `remaining_stock_kg = NULL` means “not recorded by the source”, not zero. The UI shows `—` or “stock not recorded”.
- Every imported row keeps `source_file`, `source_sheet`, `source_row`, `source_reference`, and a unique `source_key`.
- Historical daily reports are inserted as `pending`, then immediately approved through `report_approvals` by `Historical import`; the trigger marks them approved with `is_historical = true` and `population_is_derived = true`.

Indexes cover farm scoping, status, date, batch/house, source keys, and the one-report-per-batch-date rule. Histories are loaded in bounded pages (200 rows) and child rows in `in()` chunks; queries list explicit columns and never use `select('*')`.

## Atomic writes

The frontend calls these database functions through repositories; UI components never query Supabase directly:

- `create_daily_report(...)`
- `update_daily_report_details(...)`
- `create_weekly_growth_record(...)`
- `update_weekly_growth_record(...)`
- `log_audit_event(...)`

Approvals use inserts into `report_approvals`; the trigger applies status changes and audit in one transaction. Approved history is protected by `prevent_approved_report_overwrite`; edits must be recorded as corrections, not silent overwrites.

## Realtime

Only `daily_reports`, `weekly_growth_records`, `report_approvals`, `audit_logs`, and `feed_inventory` are added to `supabase_realtime`. The client subscribes with a `farm_id=eq.<uuid>` filter and refetches through the repository layer; components do not manage channels.

## Local workbook mode

Generator: `scripts/export_workbook_snapshot.py`

Output: `src/data/workbookSnapshot.ts`

This exporter reuses the parsers in `scripts/import_samtawi_report.py`, so the browser snapshot and the SQL import describe the same source rows. It is deterministic and safe to rerun:

```powershell
python -X utf8 scripts/export_workbook_snapshot.py
# or, for another workbook:
python -X utf8 scripts/export_workbook_snapshot.py "path/to/ሳምታዊ ሪፖርት 1.xlsx"
```

The generated snapshot contains:

- 2 sheds (`Block 1`, `Block 2`) and 2 historical batches
- 20 approved daily reports (15 + 5 days)
- 10 feed ingredient receipt rows from `ግብዓት`
- 12 feed-machine/other task rows
- provenance for every row, including source file, sheet, row, and reference
- empty weekly growth, financial, and transaction arrays because the workbook has no such values

Workbook-mode farmer edits and manager decisions are held in browser memory for the session. Refresh restores the source snapshot. Switch to `VITE_DATA_SOURCE=supabase` to persist records.

## Importing the supplied workbook into Supabase

Generator: `scripts/import_samtawi_report.py`

Source workbook: `C:\Users\Meraf\Downloads\Telegram Desktop\ሳምታዊ ሪፖርት 1.xlsx`

Regenerate SQL:

```powershell
python -X utf8 scripts/import_samtawi_report.py
# or, for another workbook:
python -X utf8 scripts/import_samtawi_report.py "path/to/ሳምታዊ ሪፖርት 1.xlsx"
```

Output: `supabase/imports/import_1.sql`. Run it after the migrations.

Included sheets:

- `ግብዓት` — ingredient receipts (10 rows)
- `ዶሮ block 1` — 15 days; received 4,290, feed 3,600 kg, mortality 60, closing 4,230
- `ዶሮ block 2` — 5 days; received 3,550, feed 1,000 kg, mortality 46, closing 3,504
- `መኖ ማቀነባበሪያ ማሽን እና ሌሎች ተግባራት` — 12 maintenance/task rows

Excluded sheet: **`ወተት እና መኖ ፍጆታ`**.

Medicine values such as `250 ግራም` in `500 ሊትር ውሃ` are kept as `measurement_text` / `dosage_text`; numeric `quantity` stays 0 because the source value is not numeric. No financial rows are generated.

The generator uses deterministic UUIDv5 IDs and unique `source_key` values with `on conflict do nothing`, so later Excel files can be imported with the same pattern without duplicating earlier rows.

## Verification queries

After applying migrations and import SQL:

```sql
select count(*) from public.chicken_houses;          -- expect 2
select count(*) from public.poultry_batches;         -- expect 2
select count(*) from public.daily_reports;           -- expect 20
select status, count(*) from public.daily_reports group by status; -- expect approved = 20
select count(*) from public.feed_inventory;          -- expect 10
select count(*) from public.maintenance_records;     -- expect 12
select count(*) from public.financial_transactions;  -- expect 0
select count(*) from public.audit_logs where action = 'historical_import'; -- expect 20
```

## Environment

The frontend reads:

- `VITE_DATA_SOURCE` — `excel` (default), `supabase`, or `demo`
- `VITE_SUPABASE_URL` — required only for `VITE_DATA_SOURCE=supabase`
- `VITE_SUPABASE_ANON_KEY` — publishable key only; never a service-role key
- `VITE_DEMO_MODE` — legacy fallback; prefer `VITE_DATA_SOURCE`

The checked-in `.env` uses `VITE_DATA_SOURCE=excel` and comments out the Supabase credentials. In Supabase mode, a missing schema/data produces a global error with Retry; the app never falls back to workbook or demo data silently.
