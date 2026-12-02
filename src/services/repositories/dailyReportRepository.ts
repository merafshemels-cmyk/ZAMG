import type { Role } from '@/lib/roles'
import type {
  ConsumptionRow,
  DailyReportRow,
  FlockRow,
  HealthRow,
  MortalityRow,
} from '@/schemas/database'
import { errorMessage, isoDateOrNull } from '@/schemas/database'
import { mapDailyReport } from '@/services/mappers/farmMapper'
import { chunks, PAGE_SIZE } from '@/services/repositories/queryUtils'
import { requireSupabase } from '@/services/supabase/client'
import type { DailyReport, FarmDate } from '@/types/farm'

const REPORT_COLUMNS = [
  'id', 'farm_id', 'chicken_house_id', 'poultry_batch_id', 'farmer_name',
  'record_date', 'record_date_original', 'record_date_calendar',
  'production_day', 'bird_age_days', 'status', 'submitted_at', 'reviewed_at',
  'reviewed_by_name', 'rejection_reason', 'population_is_derived',
  'is_historical', 'source_file', 'source_sheet', 'source_row',
  'source_reference', 'source_key',
].join(', ')

const FLOCK_COLUMNS =
  'id, report_id, opening_count, received, sold, transfers_in, transfers_out, closing_count'
const MORTALITY_COLUMNS = 'id, report_id, mortality_count, age_band, cause, remark'
const CONSUMPTION_COLUMNS =
  'id, report_id, feed_type, feed_type_original, unit_label, received_kg, consumed_kg, other_stock_reduction_kg, remaining_stock_kg, remark'
const HEALTH_COLUMNS =
  'id, report_id, consumption_type, measurement, quantity, measurement_text, dosage_text, observation, action_taken, remark'

export type CreateDailyDraftInput = {
  farmId: string
  shedId: string
  batchId: string
  actorName: string
  actorRole: Role
  date: string
  openingCount: number
  received: number
  mortality: number
  soldOrTransferred: number
  feedType: string
  feedReceivedKg: number
  feedConsumedKg: number
  remainingStockKg: number | null
  observation: string
  actionTaken: string
  consumptionType: string
  measurement: string
  quantity: number
}

export type UpdateDailyReportInput = {
  farmId: string
  reportId: string
  actorName: string
  actorRole: Role
  /** Full date to store, preserving the imported original when unchanged. */
  date: FarmDate
  openingCount: number
  received: number
  soldOrTransferred: number
  mortality: number
  mortalityAgeBand: string
  mortalityCause: string
  feedType: string
  consumedKg: number
  remainingStockKg: number
  observation: string
  actionTaken: string
  consumptionType: string
  measurement: string
  quantity: number
}

async function fetchChildRows<T>(
  table: 'daily_flock_records' | 'mortality_records' | 'daily_consumption_records' | 'health_records',
  columns: string,
  reportIds: string[],
): Promise<T[]> {
  if (reportIds.length === 0) return []
  const supabase = requireSupabase()
  const rows: T[] = []

  for (const ids of chunks(reportIds)) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .in('report_id', ids)

    if (error) throw error
    rows.push(...((data ?? []) as T[]))
  }
  return rows
}

/** Fetch history in bounded pages, then join child records in bounded chunks. */
export async function listDailyReports(farmId: string): Promise<DailyReport[]> {
  const supabase = requireSupabase()
  const rows: DailyReportRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('daily_reports')
      .select(REPORT_COLUMNS)
      .eq('farm_id', farmId)
      .order('record_date_original', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw error
    const page = (data ?? []) as unknown as DailyReportRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  const ids = rows.map((row) => row.id)
  const [flocks, mortalities, consumptions, healthRows] = await Promise.all([
    fetchChildRows<FlockRow>('daily_flock_records', FLOCK_COLUMNS, ids),
    fetchChildRows<MortalityRow>('mortality_records', MORTALITY_COLUMNS, ids),
    fetchChildRows<ConsumptionRow>(
      'daily_consumption_records',
      CONSUMPTION_COLUMNS,
      ids,
    ),
    fetchChildRows<HealthRow>('health_records', HEALTH_COLUMNS, ids),
  ])

  const byId = <T extends { report_id: string }>(list: T[]) =>
    new Map(list.map((item) => [item.report_id, item]))

  const flockById = byId(flocks)
  const mortalityById = byId(mortalities)
  const consumptionById = byId(consumptions)
  const healthById = byId(healthRows)

  return rows.map((row) =>
    mapDailyReport(row, {
      flock: flockById.get(row.id),
      mortality: mortalityById.get(row.id),
      consumption: consumptionById.get(row.id),
      health: healthById.get(row.id),
    }),
  )
}

export async function createDailyDraft(input: CreateDailyDraftInput): Promise<string> {
  const supabase = requireSupabase()
  const { data, error } = await supabase.rpc('create_daily_report', {
    p_farm_id: input.farmId,
    p_chicken_house_id: input.shedId,
    p_poultry_batch_id: input.batchId,
    p_actor_name: input.actorName,
    p_actor_role: input.actorRole,
    p_record_date: isoDateOrNull(input.date),
    p_record_date_original: input.date,
    p_record_date_calendar: isoDateOrNull(input.date) ? 'gregorian' : 'unspecified',
    p_production_day: null,
    p_bird_age_days: null,
    p_opening_count: input.openingCount,
    p_received: input.received,
    p_mortality: input.mortality,
    p_sold: input.soldOrTransferred,
    p_feed_type: input.feedType,
    p_feed_received: input.feedReceivedKg,
    p_feed_consumed: input.feedConsumedKg,
    p_remaining_stock: input.remainingStockKg,
    p_observation: input.observation,
    p_action_taken: input.actionTaken,
    p_consumption_type: input.consumptionType,
    p_measurement: input.measurement,
    p_quantity: input.quantity,
  })

  if (error) throw error
  if (typeof data !== 'string' && typeof data !== 'number') {
    throw new Error('The report was saved but its identifier was not returned.')
  }
  return String(data)
}

export async function submitDailyReport(id: string): Promise<void> {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('daily_reports')
    .update({ status: 'pending', submitted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'draft')
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Only a draft report can be submitted.')
  }
}

export async function updateDailyReport(
  input: UpdateDailyReportInput,
): Promise<void> {
  const supabase = requireSupabase()
  const { error } = await supabase.rpc('update_daily_report_details', {
    p_report_id: input.reportId,
    p_farm_id: input.farmId,
    p_actor_name: input.actorName,
    p_actor_role: input.actorRole,
    p_record_date: isoDateOrNull(input.date.original),
    p_record_date_original: input.date.original,
    p_record_date_calendar: input.date.calendar,
    p_opening_count: input.openingCount,
    p_received: input.received,
    p_sold: input.soldOrTransferred,
    p_mortality: input.mortality,
    p_mortality_age_band: input.mortalityAgeBand,
    p_mortality_cause: input.mortalityCause,
    p_feed_type: input.feedType,
    p_feed_consumed: input.consumedKg,
    p_remaining_stock: input.remainingStockKg,
    p_observation: input.observation,
    p_action_taken: input.actionTaken,
    p_consumption_type: input.consumptionType,
    p_measurement: input.measurement,
    p_quantity: input.quantity,
  })

  if (error) throw errorMessage(error)
}
