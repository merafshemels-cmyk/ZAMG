import type {
  DailyReport,
  FinancialTransaction,
  ReportStatus,
  WeeklyGrowthRecord,
} from '@/types/farm'

export const statusLabels: Record<ReportStatus, string> = {
  draft: 'Draft',
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
}

export function approvedReports(reports: DailyReport[]) {
  return reports.filter((report) => report.status === 'approved')
}

export function reportsByStatus(reports: DailyReport[], status: ReportStatus) {
  return reports.filter((report) => report.status === status)
}

export function weeklyReportsByStatus(
  reports: WeeklyGrowthRecord[],
  status: ReportStatus,
) {
  return reports.filter((report) => report.status === status)
}

export function summarizeReports(reports: DailyReport[]) {
  return reports.reduce(
    (totals, report) => {
      totals.closingPopulation += report.chicken.closingCount
      totals.mortality += report.chicken.mortality
      totals.received += report.chicken.received
      totals.soldOrTransferred += report.chicken.soldOrTransferred
      totals.feedConsumedKg += report.feed.consumedKg
      totals.feedReceivedKg += report.feed.receivedKg
      totals.feedStockKg += report.feed.remainingStockKg ?? 0
      return totals
    },
    {
      closingPopulation: 0,
      mortality: 0,
      received: 0,
      soldOrTransferred: 0,
      feedConsumedKg: 0,
      feedReceivedKg: 0,
      feedStockKg: 0,
    },
  )
}

export function summarizeFinances(transactions: FinancialTransaction[]) {
  return transactions.reduce(
    (totals, transaction) => {
      if (transaction.kind === 'income') totals.incomeEtb += transaction.amountEtb
      else totals.expenseEtb += transaction.amountEtb
      if (transaction.category === 'feed') totals.feedEtb += transaction.amountEtb
      if (transaction.category === 'medicine')
        totals.medicineEtb += transaction.amountEtb
      if (transaction.category === 'other') totals.otherEtb += transaction.amountEtb
      return totals
    },
    {
      incomeEtb: 0,
      expenseEtb: 0,
      feedEtb: 0,
      medicineEtb: 0,
      otherEtb: 0,
      netEtb: 0,
    },
  )
}

export function summarizeFinancesWithNet(transactions: FinancialTransaction[]) {
  const totals = summarizeFinances(transactions)
  return { ...totals, netEtb: totals.incomeEtb - totals.expenseEtb }
}

export function shedName(id: string, sheds: { id: string; name: string }[]) {
  return sheds.find((shed) => shed.id === id)?.name ?? id
}

export function batchName(id: string, batches: { id: string; name: string }[]) {
  return batches.find((batch) => batch.id === id)?.name ?? id
}
