import type { FarmSnapshot } from '@/types/farm'
import { isExcelMode } from '@/lib/supabase'
import { loadWorkbookSnapshot } from '@/services/workbook/localWorkbookService'
import { submitApproval, type ApprovalInput } from '@/services/repositories/approvalRepository'
import { listAuditTrail } from '@/services/repositories/auditRepository'
import {
  createDailyDraft,
  listDailyReports,
  submitDailyReport,
  updateDailyReport,
  type CreateDailyDraftInput,
  type UpdateDailyReportInput,
} from '@/services/repositories/dailyReportRepository'
import { listFinancialTransactions } from '@/services/repositories/financeRepository'
import { loadFarmStructure } from '@/services/repositories/structureRepository'
import {
  createWeeklyGrowth,
  listWeeklyGrowth,
  updateWeeklyGrowth,
  type CreateWeeklyInput,
  type UpdateWeeklyInput,
} from '@/services/repositories/weeklyGrowthRepository'

export type FarmDataSnapshot = FarmSnapshot

const EMPTY_SNAPSHOT: FarmSnapshot = {
  farmId: null,
  sheds: [],
  batches: [],
  reports: [],
  weeklyReports: [],
  transactions: [],
  auditTrail: [],
  feedInventory: [],
  maintenanceRecords: [],
}

export async function loadFarmDataSnapshot(): Promise<FarmSnapshot> {
  // Workbook mode never touches Supabase, so an empty/unapplied schema cannot
  // block the app from showing the farm's real historical records.
  if (isExcelMode) return loadWorkbookSnapshot()

  const structure = await loadFarmStructure()
  if (!structure.farmId) return { ...EMPTY_SNAPSHOT }

  const [reports, weeklyReports, transactions, auditTrail] = await Promise.all([
    listDailyReports(structure.farmId),
    listWeeklyGrowth(structure.farmId),
    listFinancialTransactions(structure.farmId),
    listAuditTrail(structure.farmId),
  ])

  return {
    farmId: structure.farmId,
    sheds: structure.sheds,
    batches: structure.batches,
    reports,
    weeklyReports,
    transactions,
    auditTrail,
    feedInventory: [],
    maintenanceRecords: [],
  }
}

/** Single entry point used by FarmDataContext. Repositories stay behind it. */
export const farmDataService = {
  load: loadFarmDataSnapshot,
  createDailyDraft,
  submitDailyReport,
  updateDailyReport,
  createWeeklyGrowth,
  updateWeeklyGrowth,
  submitApproval,
}

export type {
  ApprovalInput,
  CreateDailyDraftInput,
  CreateWeeklyInput,
  UpdateDailyReportInput,
  UpdateWeeklyInput,
}
