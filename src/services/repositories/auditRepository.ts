import type { AuditRow } from '@/schemas/database'
import { isDecisionAudit, mapAuditRow } from '@/services/mappers/farmMapper'
import { PAGE_SIZE } from '@/services/repositories/queryUtils'
import { requireSupabase } from '@/services/supabase/client'
import type { ReviewAudit } from '@/types/farm'

const AUDIT_COLUMNS = [
  'id', 'farm_id', 'actor_name', 'actor_role', 'action', 'entity_type',
  'entity_id', 'details', 'is_historical', 'source_reference', 'created_at',
].join(', ')

/** Paginated, decision-only audit history for the manager's history page. */
export async function listAuditTrail(farmId: string): Promise<ReviewAudit[]> {
  const supabase = requireSupabase()
  const rows: AuditRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('audit_logs')
      .select(AUDIT_COLUMNS)
      .eq('farm_id', farmId)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw error
    const page = (data ?? []) as unknown as AuditRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  return rows.filter(isDecisionAudit).map(mapAuditRow)
}
