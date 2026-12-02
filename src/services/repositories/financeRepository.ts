import type { FinancialTransactionRow } from '@/schemas/database'
import { mapFinancialTransaction } from '@/services/mappers/farmMapper'
import { PAGE_SIZE } from '@/services/repositories/queryUtils'
import { requireSupabase } from '@/services/supabase/client'
import type { FinancialTransaction } from '@/types/farm'

const TRANSACTION_COLUMNS = [
  'id', 'farm_id', 'transaction_date', 'transaction_date_original',
  'transaction_date_calendar', 'kind', 'category', 'description', 'amount_etb',
  'is_historical', 'source_file', 'source_sheet', 'source_row', 'source_reference',
].join(', ')

/** Paginated history. The source workbook contains no financial amounts. */
export async function listFinancialTransactions(
  farmId: string,
): Promise<FinancialTransaction[]> {
  const supabase = requireSupabase()
  const rows: FinancialTransactionRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('financial_transactions')
      .select(TRANSACTION_COLUMNS)
      .eq('farm_id', farmId)
      .order('transaction_date_original', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw error
    const page = (data ?? []) as unknown as FinancialTransactionRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  return rows.map(mapFinancialTransaction)
}
