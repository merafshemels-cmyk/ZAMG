import type { ProfileRow } from '@/schemas/database'
import { requireSupabase } from '@/services/supabase/client'

const PROFILE_COLUMNS = 'id, farm_id, full_name, role, phone, is_active'

/** Local staff profiles. These are not Supabase Auth users. */
export async function listProfiles(): Promise<ProfileRow[]> {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('is_active', true)
    .order('full_name', { ascending: true })

  if (error) throw error
  return (data ?? []) as ProfileRow[]
}

export async function findProfileByName(name: string): Promise<ProfileRow | null> {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('is_active', true)
    .ilike('full_name', name.trim())
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return (data as ProfileRow | null) ?? null
}
