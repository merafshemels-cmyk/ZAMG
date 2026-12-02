import { requireSupabase } from '@/services/supabase/client'

export type ApprovalInput = {
  farmId: string
  kind: 'daily' | 'weekly'
  reportId: string
  decision: 'approved' | 'rejected'
  reason?: string
  reviewerName: string
}

/** The database trigger validates state, applies the decision and writes audit. */
export async function submitApproval(input: ApprovalInput): Promise<void> {
  const supabase = requireSupabase()
  const { error } = await supabase.from('report_approvals').insert({
    farm_id: input.farmId,
    report_kind: input.kind,
    daily_report_id: input.kind === 'daily' ? input.reportId : null,
    weekly_growth_record_id: input.kind === 'weekly' ? input.reportId : null,
    decision: input.decision,
    reason: input.reason?.trim() || null,
    reviewer_id: null,
    reviewer_name: input.reviewerName.trim(),
    reviewed_at: new Date().toISOString(),
  })

  if (error) throw error
}
