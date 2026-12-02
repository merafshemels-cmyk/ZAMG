import type { Role } from '@/lib/roles'
import type { WeeklyGrowthRow } from '@/schemas/database'
import { errorMessage, isoDateOrNull } from '@/schemas/database'
import { mapWeeklyGrowth } from '@/services/mappers/farmMapper'
import { PAGE_SIZE } from '@/services/repositories/queryUtils'
import { requireSupabase } from '@/services/supabase/client'
import type { WeeklyGrowthRecord } from '@/types/farm'

const WEEKLY_COLUMNS = [
  'id', 'farm_id', 'chicken_house_id', 'poultry_batch_id', 'farmer_name',
  'week_number', 'record_date', 'record_date_original', 'record_date_calendar',
  'average_weight', 'weight_unit', 'sample_count', 'photo_url', 'notes',
  'status', 'submitted_at', 'reviewed_at', 'reviewed_by_name',
  'rejection_reason', 'is_historical', 'source_file', 'source_sheet',
  'source_row', 'source_reference',
].join(', ')

export type CreateWeeklyInput = {
  farmId: string
  shedId: string
  batchId: string
  actorName: string
  actorRole: Role
}

export type UpdateWeeklyInput = {
  farmId: string
  reportId: string
  actorName: string
  actorRole: Role
  weekNumber: number
  date: string
  averageWeight: number
  weightUnit: 'g' | 'kg'
  sampleCount: number
  photoDataUrl?: string
  notes: string
}

export async function listWeeklyGrowth(farmId: string): Promise<WeeklyGrowthRecord[]> {
  const supabase = requireSupabase()
  const rows: WeeklyGrowthRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('weekly_growth_records')
      .select(WEEKLY_COLUMNS)
      .eq('farm_id', farmId)
      .order('week_number', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw error
    const page = (data ?? []) as unknown as WeeklyGrowthRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  return rows.map(mapWeeklyGrowth)
}

export async function createWeeklyGrowth(input: CreateWeeklyInput): Promise<string> {
  const supabase = requireSupabase()
  const date = new Date().toISOString().slice(0, 10)
  const { data, error } = await supabase.rpc('create_weekly_growth_record', {
    p_farm_id: input.farmId,
    p_chicken_house_id: input.shedId,
    p_poultry_batch_id: input.batchId,
    p_actor_name: input.actorName,
    p_actor_role: input.actorRole,
    p_record_date: isoDateOrNull(date),
    p_record_date_original: date,
    p_record_date_calendar: 'gregorian',
    p_average_weight: 0,
    p_weight_unit: 'g',
    p_sample_count: 20,
    p_notes: '',
  })

  if (error) throw error
  if (typeof data !== 'string' && typeof data !== 'number') {
    throw new Error('The weekly check was saved but its identifier was not returned.')
  }
  return String(data)
}

export async function updateWeeklyGrowth(input: UpdateWeeklyInput): Promise<void> {
  const supabase = requireSupabase()
  const { error } = await supabase.rpc('update_weekly_growth_record', {
    p_report_id: input.reportId,
    p_farm_id: input.farmId,
    p_actor_name: input.actorName,
    p_actor_role: input.actorRole,
    p_week_number: input.weekNumber,
    p_record_date: isoDateOrNull(input.date),
    p_record_date_original: input.date,
    p_record_date_calendar: isoDateOrNull(input.date) ? 'gregorian' : 'unspecified',
    p_average_weight: input.averageWeight,
    p_weight_unit: input.weightUnit,
    p_sample_count: input.sampleCount,
    p_photo_url: input.photoDataUrl ?? null,
    p_notes: input.notes,
  })

  if (error) throw errorMessage(error)
}
