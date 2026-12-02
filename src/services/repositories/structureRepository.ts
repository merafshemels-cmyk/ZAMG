import type { Batch, Shed } from '@/types/farm'
import type { ChickenHouseRow, FarmRow, PoultryBatchRow } from '@/schemas/database'
import { mapBatch, mapShed } from '@/services/mappers/farmMapper'
import { requireSupabase } from '@/services/supabase/client'

export type FarmStructure = {
  farmId: string | null
  sheds: Shed[]
  batches: Batch[]
}

const FARM_COLUMNS = 'id, name, location, timezone'
const HOUSE_COLUMNS =
  'id, farm_id, name, capacity_note, is_active, source_reference'
const BATCH_COLUMNS =
  'id, farm_id, chicken_house_id, name, start_date, start_date_original, start_date_calendar, initial_count, status, source_reference'

/** Load the single farm's houses and batches. No demo fallback in production. */
export async function loadFarmStructure(): Promise<FarmStructure> {
  const supabase = requireSupabase()
  const { data: farmData, error: farmError } = await supabase
    .from('farms')
    .select(FARM_COLUMNS)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (farmError) throw farmError
  const farm = (farmData as FarmRow | null) ?? null
  if (!farm) return { farmId: null, sheds: [], batches: [] }

  const { data: houseData, error: houseError } = await supabase
    .from('chicken_houses')
    .select(HOUSE_COLUMNS)
    .eq('farm_id', farm.id)
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (houseError) throw houseError
  const houses = (houseData ?? []) as ChickenHouseRow[]
  const shedIds = houses.map((house) => house.id)
  if (shedIds.length === 0) return { farmId: farm.id, sheds: [], batches: [] }

  const { data: batchData, error: batchError } = await supabase
    .from('poultry_batches')
    .select(BATCH_COLUMNS)
    .eq('farm_id', farm.id)
    .in('chicken_house_id', shedIds)
    .order('name', { ascending: true })

  if (batchError) throw batchError

  return {
    farmId: farm.id,
    sheds: houses.map(mapShed),
    batches: ((batchData ?? []) as PoultryBatchRow[]).map(mapBatch),
  }
}
