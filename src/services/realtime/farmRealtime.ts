import { supabase } from '@/services/supabase/client'

const WATCHED_TABLES = [
  'daily_reports',
  'weekly_growth_records',
  'report_approvals',
  'audit_logs',
  'feed_inventory',
] as const

/**
 * Selective realtime: only the farm's own changes trigger a repository refetch.
 * The UI never subscribes to Supabase directly.
 */
export function subscribeToFarmChanges(
  farmId: string,
  onChange: () => void,
): () => void {
  const client = supabase
  if (!client) return () => {}

  const channel = client.channel(`zmg-farm-${farmId}`)
  for (const table of WATCHED_TABLES) {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter: `farm_id=eq.${farmId}`,
      },
      onChange,
    )
  }
  channel.subscribe()

  return () => {
    void client.removeChannel(channel)
  }
}
