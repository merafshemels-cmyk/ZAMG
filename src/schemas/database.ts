/**
 * Explicit database row shapes used by the repository layer.
 *
 * These types deliberately list every selected column: the app never uses
 * `select('*')`, and this file is the single place where database field names
 * are translated into the domain vocabulary used by the UI.
 */

export type DbCalendar = 'ethiopian' | 'gregorian' | 'unspecified'
export type DbReportStatus = 'draft' | 'pending' | 'approved' | 'rejected'
export type DbRole = 'farmer' | 'manager' | 'owner'

export type FarmRow = {
  id: string
  name: string
  location: string | null
  timezone: string
}

export type ProfileRow = {
  id: string
  farm_id: string | null
  full_name: string
  role: DbRole
  phone: string | null
  is_active: boolean
}

export type ChickenHouseRow = {
  id: string
  farm_id: string
  name: string
  capacity_note: string
  is_active: boolean
  source_reference: string | null
}

export type PoultryBatchRow = {
  id: string
  farm_id: string
  chicken_house_id: string
  name: string
  start_date: string | null
  start_date_original: string | null
  start_date_calendar: DbCalendar
  initial_count: number | null
  status: 'active' | 'completed' | 'archived'
  source_reference: string | null
}

export type DailyReportRow = {
  id: string
  farm_id: string
  chicken_house_id: string
  poultry_batch_id: string
  farmer_name: string
  record_date: string | null
  record_date_original: string
  record_date_calendar: DbCalendar
  production_day: number | null
  bird_age_days: number | null
  status: DbReportStatus
  submitted_at: string | null
  reviewed_at: string | null
  reviewed_by_name: string | null
  rejection_reason: string | null
  population_is_derived: boolean
  is_historical: boolean
  source_file: string | null
  source_sheet: string | null
  source_row: number | null
  source_reference: string | null
}

export type FlockRow = {
  id: string
  report_id: string
  opening_count: number
  received: number
  sold: number
  transfers_in: number
  transfers_out: number
  closing_count: number
}

export type MortalityRow = {
  id: string
  report_id: string
  mortality_count: number
  age_band: string | null
  cause: string | null
  remark: string | null
}

export type ConsumptionRow = {
  id: string
  report_id: string
  feed_type: string
  feed_type_original: string | null
  unit_label: string
  received_kg: number
  consumed_kg: number
  other_stock_reduction_kg: number
  remaining_stock_kg: number | null
  remark: string | null
}

export type HealthRow = {
  id: string
  report_id: string
  consumption_type: string
  measurement: string
  quantity: number
  measurement_text: string | null
  dosage_text: string | null
  observation: string
  action_taken: string
  remark: string | null
}

export type WeeklyGrowthRow = {
  id: string
  farm_id: string
  chicken_house_id: string
  poultry_batch_id: string
  farmer_name: string
  week_number: number
  record_date: string | null
  record_date_original: string
  record_date_calendar: DbCalendar
  average_weight: number
  weight_unit: 'g' | 'kg'
  sample_count: number
  photo_url: string | null
  notes: string
  status: DbReportStatus
  submitted_at: string | null
  reviewed_at: string | null
  reviewed_by_name: string | null
  rejection_reason: string | null
  is_historical: boolean
  source_file: string | null
  source_sheet: string | null
  source_row: number | null
  source_reference: string | null
}

export type FinancialTransactionRow = {
  id: string
  farm_id: string
  transaction_date: string | null
  transaction_date_original: string
  transaction_date_calendar: DbCalendar
  kind: 'income' | 'expense'
  category: 'sales' | 'feed' | 'medicine' | 'other'
  description: string
  amount_etb: number
  is_historical: boolean
  source_file: string | null
  source_sheet: string | null
  source_row: number | null
  source_reference: string | null
}

export type AuditRow = {
  id: string
  farm_id: string | null
  actor_name: string
  actor_role: DbRole | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  is_historical: boolean
  source_reference: string | null
  created_at: string
}

export function errorMessage(error: unknown, fallback = 'The request could not be completed.'): string {
  if (typeof error === 'string' && error.trim()) return error
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  return fallback
}

export function numeric(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

/** Only unambiguous ISO dates become real dates; source text is preserved separately. */
export function isoDateOrNull(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}
