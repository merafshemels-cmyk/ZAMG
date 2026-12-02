import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(url && anonKey)

export type DataSource = 'excel' | 'supabase' | 'demo'

function readDataSource(): DataSource {
  const configured = import.meta.env.VITE_DATA_SOURCE
  if (configured === 'excel' || configured === 'supabase' || configured === 'demo') {
    return configured
  }
  if (import.meta.env.VITE_DEMO_MODE === 'true') return 'demo'
  // Prefer a configured database, but never require one: with no configuration
  // at all, show the supplied workbook instead of dropping into demo data.
  return isSupabaseConfigured ? 'supabase' : 'excel'
}

/** Explicit app mode. Workbook mode is the default when nothing is configured. */
export const dataSource: DataSource = readDataSource()
export const isExcelMode = dataSource === 'excel'
export const isDemoMode = dataSource === 'demo'

/**
 * ZMG does not use Supabase Auth. The publishable anon key is used for data
 * access only; session storage is disabled so no one can mistake the role
 * selector for a login. See docs/DATABASE.md for the security implications.
 */
export const supabase: SupabaseClient | null =
  isSupabaseConfigured && dataSource === 'supabase'
    ? createClient(url!, anonKey!, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not enabled for this app mode.')
  return supabase
}
