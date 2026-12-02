# ZAMG

Poultry farm management app for a broiler farm. Built with React, Vite,
TypeScript, Tailwind CSS, shadcn-style components, Supabase, Recharts and
Lucide React.

## Current stage

The app runs from the supplied `ሳምታዊ ሪፖርት 1.xlsx` workbook by default. It opens
directly in the farmer workspace, uses a top-bar role dropdown to switch between
Farmer, Manager and Owner, and keeps the role-specific approval workflow and
owner dashboard intact.

The default **workbook mode** loads 2 sheds, 2 historical batches, 20 approved
daily reports, 10 feed ingredient receipts, and 12 maintenance/task rows. Dates,
units, and source rows are preserved exactly as written. Historical records are
read-only; new farmer entries and manager decisions stay in browser memory for
the session. Supabase persistence is available as an explicit opt-in mode once
the schema is applied. Illustrative demo mode is separate and clearly labeled.

### What is implemented

- **Farmer** — a **Farm records** page with shed and batch selectors, a compact top summary showing **Population** and **Average weight**, and four
  two-shade cards: daily consumption, vitamin and medicine, mortality, and weekly growth check. Each card
  shows its summary first; tapping the card opens a quick entry form, and the
  coloured `+` icon does the same: consumption amber,
  vitamin and medicine blue, and mortality red. Mortality is recorded with three simple
  dropdowns: **Chicken age**, **Chickens died** and **Cause**. Daily consumption
  uses two dropdowns: **Feed type** and **Daily consumption (kg)**; remaining
  stock updates automatically. The vitamin and medicine card records vitamin or medicine
  consumption with **Type** (Vitamin or Medicine only), **Measurement**
  (ml, g, tablet, sachet or dose) and **How many**. Its dated
  history of the last **18 days** is read-only. Imported workbook rows show the
  original Ethiopian date text and source row, and approved history is read-only.
  The **Daily entry** page creates a new report for a new day or correction.
  The weekly growth check card records week, date, average weight, unit, sample
  size, photo, and notes, and sends it to the manager for approval. Adding or
  editing a section sends that record back to the manager for review.
- **Manager** — see a notification badge and an approval prompt whenever a
  farmer submits a report. Review Reports shows the farmer's daily cards (daily consumption, vitamin and medicine, mortality) and weekly growth checks; the coloured card icon becomes an approval button, and a rejection
  reason box sits below the cards. Approve or reject with a required reason and
  inspect the decision audit trail. Managers cannot edit farm figures. Approval
  stores the report in the owner's approved data.
- **Owner** — the **Reports** page is the landing page and carries the
  approved-only figures, shed/batch summaries and report tables; approved
  reports are stored here after manager approval, while pending and rejected
  reports are shown separately and never counted as official figures. The
  workbook contains no financial amounts, so workbook mode does not invent ETB
  values. There is no separate overview dashboard.

## Role switching

There is no sign-in screen. The dropdown in the top bar switches the active role
view between **Farmer**, **Manager** and **Owner**. Switching roles keeps the
in-memory workbook records, so a farmer edit can be reviewed immediately by the
manager and then checked on the owner Reports page. All owner figures still come
only from approved reports. The role selector is a UI convenience, not a
security boundary.

## Run locally

```bash
npm install
npm run dev
```

`.env` uses `VITE_DATA_SOURCE=excel`, so the app opens with the real workbook
records at `/app/farmer`. Use the top-bar dropdown to preview the three roles.

Regenerate the local snapshot after changing the workbook:

```bash
python -X utf8 scripts/export_workbook_snapshot.py
```

## Connect Supabase

Supabase is optional. Workbook mode does not require any Supabase schema.

1. Apply the migrations in order:
   - `supabase/migrations/0001_profiles_rls.sql`
   - `supabase/migrations/0002_zmg_core_schema.sql`
   - `supabase/migrations/0003_zmg_rls_and_workflow.sql`
   - `supabase/imports/import_1.sql`
2. Uncomment `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`.
3. Set `VITE_DATA_SOURCE=supabase`.
4. Restart the dev server.

There are no Supabase auth users or profiles to create. The app records the
operator name selected in the sidebar, not `auth.uid()`. The frontend only uses
the publishable anon key. Never place a service-role key in a `VITE_` variable
or in frontend code.

## Commands

- `npm run dev` — start the development server
- `npm run build` — type-check and build for production
- `npm run lint` — lint files
- `npm run preview` — preview the production build

## Remaining work

- Decide whether workbook-mode edits should persist locally across refresh.
- Apply the Supabase schema/import when database persistence is wanted.
- Add owner user/farm settings management.
- Add a real authorization flow if the app is exposed beyond a trusted group.
