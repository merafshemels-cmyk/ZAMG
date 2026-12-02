import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { useAuth } from '@/context/AuthContext'
import {
  batches as demoBatches,
  sheds as demoSheds,
  initialAuditTrail,
  initialDailyReports,
  initialFinancialTransactions,
  initialWeeklyGrowthRecords,
} from '@/data/demoFarmData'
import { toGregorianISO } from '@/lib/ethiopianCalendar'
import type { Role } from '@/lib/roles'
import { isDemoMode, isExcelMode } from '@/lib/supabase'
import { errorMessage } from '@/schemas/database'
import { farmDataService } from '@/services/farmDataService'
import { subscribeToFarmChanges } from '@/services/realtime/farmRealtime'
import { loadWorkbookSnapshot } from '@/services/workbook/localWorkbookService'
import type {
  Batch,
  DailyReport,
  FarmDate,
  FeedInventoryRecord,
  FinancialTransaction,
  MaintenanceRecord,
  Provenance,
  ReviewAudit,
  Shed,
  WeeklyGrowthRecord,
  WorkbookSource,
} from '@/types/farm'

export type DailyEntryInput = {
  shedId: string
  batchId: string
  date: string
  submittedBy: string
  openingCount: number
  received: number
  mortality: number
  soldOrTransferred: number
  feedType: string
  feedReceivedKg: number
  feedConsumedKg: number
  remainingStockKg: number | null
  observation: string
  actionTaken: string
  consumptionType: string
  measurement: string
  quantity: number
}

export type ChickenUpdate = {
  openingCount: number
  received: number
  soldOrTransferred: number
}

export type FeedConsumptionUpdate = {
  feedType: string
  consumedKg: number
  /** Gregorian date chosen by the farmer; omitted when the day is unchanged. */
  date?: string
}

export type MortalityUpdate = {
  count: number
  ageBand: string
  cause: string
  /** Gregorian date chosen by the farmer; omitted when the day is unchanged. */
  date?: string
}

export type HealthUpdate = {
  observation: string
  actionTaken: string
  consumptionType: string
  measurement: string
  quantity: number
  /** Gregorian date chosen by the farmer; omitted when the day is unchanged. */
  date?: string
}

export type WeeklyGrowthUpdate = {
  weekNumber: number
  date: string
  averageWeight: number
  weightUnit: 'g' | 'kg'
  sampleCount: number
  photoDataUrl?: string
  notes: string
}

type FarmDataContextValue = {
  sheds: Shed[]
  batches: Batch[]
  reports: DailyReport[]
  weeklyReports: WeeklyGrowthRecord[]
  transactions: FinancialTransaction[]
  auditTrail: ReviewAudit[]
  feedInventory: FeedInventoryRecord[]
  maintenanceRecords: MaintenanceRecord[]
  workbookSource: WorkbookSource | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  saveDraft: (input: DailyEntryInput) => Promise<string | null>
  submitReport: (id: string) => Promise<string | null>
  reviewReport: (
    id: string,
    decision: 'approved' | 'rejected',
    reason?: string,
  ) => Promise<string | null>
  reviewWeeklyReport: (
    id: string,
    decision: 'approved' | 'rejected',
    reason?: string,
  ) => Promise<string | null>
  updateChickenRecord: (id: string, input: ChickenUpdate) => Promise<string | null>
  updateFeedConsumption: (
    id: string,
    input: FeedConsumptionUpdate,
  ) => Promise<string | null>
  updateMortality: (id: string, input: MortalityUpdate) => Promise<string | null>
  updateHealthObservation: (
    id: string,
    input: HealthUpdate,
  ) => Promise<string | null>
  updateWeeklyGrowth: (
    id: string,
    input: WeeklyGrowthUpdate,
  ) => Promise<string | null>
  createWeeklyGrowth: (shedId: string, batchId: string) => Promise<string | null>
  /** False for older imported history that is intentionally read-only. */
  canEditRecord: (record: { isHistorical?: boolean; date: { original: string } }) => boolean
}

const FarmDataContext = createContext<FarmDataContextValue | null>(null)

/** Demo and workbook modes both keep mutations in browser memory. */
const localMode = isDemoMode || isExcelMode
/** Seed the first render with real workbook rows instead of an empty shell. */
const initialWorkbook = isExcelMode ? loadWorkbookSnapshot() : null

/**
 * Workbook-mode corrections are saved in this browser so a refresh does not
 * throw away a farmer's or manager's fix. Demo mode stays ephemeral.
 */
const WORKBOOK_SESSION_KEY = 'zmg-workbook-session-v1'

/** Imported workbook history older than this window is read-only. */
const RECENT_HISTORY_DAYS = 7

type WorkbookSessionState = {
  reports: DailyReport[]
  weeklyReports: WeeklyGrowthRecord[]
  auditTrail: ReviewAudit[]
}

function readWorkbookSession(): WorkbookSessionState | null {
  if (!isExcelMode || typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(WORKBOOK_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WorkbookSessionState>
    if (!Array.isArray(parsed.reports) || !Array.isArray(parsed.weeklyReports)) {
      return null
    }
    return {
      reports: parsed.reports,
      weeklyReports: parsed.weeklyReports,
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail : [],
    }
  } catch {
    return null
  }
}

const initialWorkbookSession = isExcelMode ? readWorkbookSession() : null

const editProvenance: Provenance = isExcelMode
  ? {
      kind: 'farm-record',
      reference: 'Added in this local workbook-backed session; not part of the source workbook.',
    }
  : {
      kind: 'illustrative',
      reference: 'Farmer entry in demo mode; not actual farm history.',
    }

const reviewProvenance: Provenance = isExcelMode
  ? {
      kind: 'farm-record',
      reference: 'Local review decision in the workbook-backed session.',
    }
  : { kind: 'illustrative', reference: 'Demo review action.' }

function sendBackForReview(report: DailyReport): DailyReport {
  return {
    ...report,
    status: 'pending',
    submittedAt: new Date().toISOString(),
    rejectionReason: undefined,
    reviewedAt: undefined,
    reviewedBy: undefined,
  }
}

function farmDateFromInput(date?: string): FarmDate | undefined {
  if (!date) return undefined
  return {
    original: date,
    calendar: 'gregorian',
    provenance: editProvenance,
  }
}

/** A chosen day applies to the report and every section stored on that day. */
function withReportDate(report: DailyReport, date?: string): DailyReport {
  const nextDate = farmDateFromInput(date)
  if (!nextDate) return report
  return {
    ...report,
    date: nextDate,
    chicken: { ...report.chicken, date: nextDate },
    feed: { ...report.feed, date: nextDate },
    health: { ...report.health, date: nextDate },
  }
}

export function FarmDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [farmId, setFarmId] = useState<string | null>(
    initialWorkbook?.farmId ?? null,
  )
  const [sheds, setSheds] = useState<Shed[]>(
    isDemoMode ? demoSheds : initialWorkbook?.sheds ?? [],
  )
  const [batches, setBatches] = useState<Batch[]>(
    isDemoMode ? demoBatches : initialWorkbook?.batches ?? [],
  )
  const [reports, setReports] = useState<DailyReport[]>(
    isDemoMode
      ? initialDailyReports
      : initialWorkbookSession?.reports ?? initialWorkbook?.reports ?? [],
  )
  const [weeklyReports, setWeeklyReports] = useState<WeeklyGrowthRecord[]>(
    isDemoMode
      ? initialWeeklyGrowthRecords
      : initialWorkbookSession?.weeklyReports ?? initialWorkbook?.weeklyReports ?? [],
  )
  const [transactions, setTransactions] = useState<FinancialTransaction[]>(
    isDemoMode ? initialFinancialTransactions : initialWorkbook?.transactions ?? [],
  )
  const [auditTrail, setAuditTrail] = useState<ReviewAudit[]>(
    isDemoMode
      ? initialAuditTrail
      : initialWorkbookSession?.auditTrail ?? initialWorkbook?.auditTrail ?? [],
  )
  const [feedInventory, setFeedInventory] = useState<FeedInventoryRecord[]>(
    initialWorkbook?.feedInventory ?? [],
  )
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>(
    initialWorkbook?.maintenanceRecords ?? [],
  )
  const [workbookSource, setWorkbookSource] = useState<WorkbookSource | null>(
    initialWorkbook?.workbook ?? null,
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (isDemoMode) {
      setSheds(demoSheds)
      setBatches(demoBatches)
      setReports(initialDailyReports)
      setWeeklyReports(initialWeeklyGrowthRecords)
      setTransactions(initialFinancialTransactions)
      setAuditTrail(initialAuditTrail)
      setFeedInventory([])
      setMaintenanceRecords([])
      setWorkbookSource(null)
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    try {
      const snapshot = await farmDataService.load()
      // In workbook mode the browser keeps corrections from earlier visits.
      const session = readWorkbookSession()
      setFarmId(snapshot.farmId)
      setSheds(snapshot.sheds)
      setBatches(snapshot.batches)
      setReports(session?.reports ?? snapshot.reports)
      setWeeklyReports(session?.weeklyReports ?? snapshot.weeklyReports)
      setTransactions(snapshot.transactions)
      setAuditTrail(session?.auditTrail ?? snapshot.auditTrail)
      setFeedInventory(snapshot.feedInventory)
      setMaintenanceRecords(snapshot.maintenanceRecords)
      setWorkbookSource(snapshot.workbook ?? null)
      setError(null)
    } catch (cause) {
      // Keep the previously loaded data visible; never replace it with demo data.
      setError(errorMessage(cause, 'Could not load farm records.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Initial Supabase read is an external-system sync; it keeps the UI in step
    // with stored farm data rather than deriving local state during render.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  useEffect(() => {
    if (!isExcelMode || typeof window === 'undefined') return
    try {
      const state: WorkbookSessionState = { reports, weeklyReports, auditTrail }
      window.localStorage.setItem(WORKBOOK_SESSION_KEY, JSON.stringify(state))
    } catch {
      // A full browser store must not break the current session. The UI still
      // keeps the change in memory and shows it until the page is refreshed.
      console.warn(
        'ZMG could not save workbook corrections in this browser. The current session still works.',
      )
    }
  }, [reports, weeklyReports, auditTrail])

  useEffect(() => {
    if (localMode || !farmId) return
    return subscribeToFarmChanges(farmId, () => {
      void load()
    })
  }, [farmId, load])

  const roleGuard = useCallback(
    (required: Role, message: string): string | null =>
      user?.role === required ? null : message,
    [user],
  )

  const farmerGuard = useCallback(
    () => roleGuard('farmer', 'Only a farmer can add a new farm record.'),
    [roleGuard],
  )

  const recordEditorGuard = useCallback(
    () =>
      user?.role === 'farmer' || user?.role === 'manager'
        ? null
        : 'Only a farmer or manager can correct farm records.',
    [user],
  )

  const latestRecordTimestamp = useMemo(() => {
    let latest = 0
    for (const report of reports) {
      const iso = toGregorianISO(report.date)
      const time = iso ? Date.parse(iso) : Number.NaN
      if (!Number.isNaN(time) && time > latest) latest = time
    }
    for (const report of weeklyReports) {
      const iso = toGregorianISO(report.date)
      const time = iso ? Date.parse(iso) : Number.NaN
      if (!Number.isNaN(time) && time > latest) latest = time
    }
    return latest
  }, [reports, weeklyReports])

  const historyEditGuard = useCallback(
    (record: {
      isHistorical?: boolean
      date: { original: string; calendar?: string }
    }): string | null => {
      if (!record.isHistorical) return null
      const iso = toGregorianISO(record.date)
      const recordTime = iso ? Date.parse(iso) : Number.NaN
      if (Number.isNaN(recordTime)) {
        return 'Older imported history cannot be edited here. Add a new correction record instead.'
      }
      const cutoff = latestRecordTimestamp - RECENT_HISTORY_DAYS * 24 * 60 * 60 * 1000
      if (recordTime < cutoff) {
        return `Only the latest ${RECENT_HISTORY_DAYS} days of imported history can be corrected. Older records are locked.`
      }
      return null
    },
    [latestRecordTimestamp],
  )

  const canEditRecord = useCallback(
    (record: {
      isHistorical?: boolean
      date: { original: string; calendar?: string }
    }) =>
      (user?.role === 'farmer' || user?.role === 'manager') &&
      historyEditGuard(record) === null,
    [historyEditGuard, user],
  )

  const managerGuard = useCallback(
    () => roleGuard('manager', 'Only a manager can review submitted reports.'),
    [roleGuard],
  )

  const runMutation = useCallback(
    async (action: () => Promise<void>): Promise<string | null> => {
      if (!farmId) {
        const message = 'No farm is configured for this Supabase project yet.'
        setError(message)
        return message
      }
      try {
        await action()
        await load()
        return null
      } catch (cause) {
        const message = errorMessage(cause)
        setError(message)
        return message
      }
    },
    [farmId, load],
  )

  const saveDraft = useCallback(
    async (input: DailyEntryInput): Promise<string | null> => {
      const guardError = farmerGuard()
      if (guardError) {
        setError(guardError)
        return null
      }

      if (localMode) {
        const id = `report-${Date.now()}`
        const date = {
          original: input.date,
          calendar: 'gregorian' as const,
          provenance: editProvenance,
        }
        const chicken = {
          id: `${id}-chickens`,
          shedId: input.shedId,
          batchId: input.batchId,
          date,
          openingCount: input.openingCount,
          received: input.received,
          mortality: input.mortality,
          mortalityAgeBand: 'Not recorded',
          mortalityCause: 'Not observed',
          soldOrTransferred: input.soldOrTransferred,
          closingCount:
            input.openingCount +
            input.received -
            input.mortality -
            input.soldOrTransferred,
          provenance: editProvenance,
        }
        const feed = {
          id: `${id}-feed`,
          shedId: input.shedId,
          batchId: input.batchId,
          date,
          feedType: input.feedType,
          receivedKg: input.feedReceivedKg,
          consumedKg: input.feedConsumedKg,
          remainingStockKg: input.remainingStockKg,
          provenance: editProvenance,
        }
        const health = {
          id: `${id}-health`,
          shedId: input.shedId,
          batchId: input.batchId,
          date,
          observation: input.observation,
          actionTaken: input.actionTaken,
          consumptionType: input.consumptionType,
          measurement: input.measurement,
          quantity: input.quantity,
          provenance: editProvenance,
        }

        setReports((current) => [
          {
            id,
            shedId: input.shedId,
            batchId: input.batchId,
            date,
            farmerName: input.submittedBy,
            status: 'draft',
            chicken,
            feed,
            health,
            provenance: editProvenance,
          },
          ...current,
        ])
        return id
      }

      if (!farmId) {
        setError('No farm is configured for this Supabase project yet.')
        return null
      }

      try {
        const id = await farmDataService.createDailyDraft({
          farmId,
          shedId: input.shedId,
          batchId: input.batchId,
          actorName: input.submittedBy,
          actorRole: user.role,
          date: input.date,
          openingCount: input.openingCount,
          received: input.received,
          mortality: input.mortality,
          soldOrTransferred: input.soldOrTransferred,
          feedType: input.feedType,
          feedReceivedKg: input.feedReceivedKg,
          feedConsumedKg: input.feedConsumedKg,
          remainingStockKg: input.remainingStockKg,
          observation: input.observation,
          actionTaken: input.actionTaken,
          consumptionType: input.consumptionType,
          measurement: input.measurement,
          quantity: input.quantity,
        })
        await load()
        return id
      } catch (cause) {
        setError(errorMessage(cause))
        return null
      }
    },
    [farmerGuard, farmId, load, user],
  )

  const submitReport = useCallback(
    async (id: string): Promise<string | null> => {
      const guardError = farmerGuard()
      if (guardError) return guardError

      if (localMode) {
        setReports((current) =>
          current.map((report) =>
            report.id === id && report.status === 'draft'
              ? sendBackForReview(report)
              : report,
          ),
        )
        return null
      }

      return runMutation(() => farmDataService.submitDailyReport(id))
    },
    [farmerGuard, runMutation],
  )

  const updateReport = useCallback(
    (
      id: string,
      update: (report: DailyReport) => DailyReport,
    ): string | null => {
      const guardError = recordEditorGuard()
      if (guardError) return guardError
      const existing = reports.find((report) => report.id === id)
      if (!existing) return 'Report not found for this date.'
      const historyError = historyEditGuard(existing)
      if (historyError) return historyError

      setReports((current) =>
        current.map((report) =>
          report.id === id ? sendBackForReview(update(report)) : report,
        ),
      )
      return null
    },
    [recordEditorGuard, historyEditGuard, reports],
  )

  const dailyUpdateFromReport = useCallback(
    (
      report: DailyReport,
      overrides: Partial<Parameters<typeof farmDataService.updateDailyReport>[0]> = {},
    ) => ({
      farmId: farmId ?? '',
      reportId: report.id,
      actorName: user.name,
      actorRole: user.role,
      date: report.date,
      openingCount: report.chicken.openingCount,
      received: report.chicken.received,
      soldOrTransferred: report.chicken.soldOrTransferred,
      mortality: report.chicken.mortality,
      mortalityAgeBand: report.chicken.mortalityAgeBand ?? 'Not recorded',
      mortalityCause: report.chicken.mortalityCause ?? 'Not observed',
      feedType: report.feed.feedType,
      consumedKg: report.feed.consumedKg,
      remainingStockKg: report.feed.remainingStockKg ?? 0,
      observation: report.health.observation,
      actionTaken: report.health.actionTaken,
      consumptionType: report.health.consumptionType,
      measurement: report.health.measurement,
      quantity: report.health.quantity,
      ...overrides,
    }),
    [farmId, user],
  )

  const updateInProduction = useCallback(
    async (report: DailyReport, overrides: Partial<
      Parameters<typeof farmDataService.updateDailyReport>[0]
    >): Promise<string | null> => {
      const guardError = recordEditorGuard()
      if (guardError) return guardError
      const historyError = historyEditGuard(report)
      if (historyError) return historyError
      return runMutation(() =>
        farmDataService.updateDailyReport(dailyUpdateFromReport(report, overrides)),
      )
    },
    [dailyUpdateFromReport, recordEditorGuard, historyEditGuard, runMutation],
  )

  const updateChickenRecord = useCallback(
    async (id: string, input: ChickenUpdate): Promise<string | null> => {
      const report = reports.find((item) => item.id === id)
      if (!report) return 'Report not found for this date.'
      if (!localMode) {
        return updateInProduction(report, {
          openingCount: input.openingCount,
          received: input.received,
          soldOrTransferred: input.soldOrTransferred,
        })
      }
      return updateReport(id, (current) => {
        const chicken = {
          ...current.chicken,
          ...input,
          closingCount:
            input.openingCount +
            input.received -
            current.chicken.mortality -
            input.soldOrTransferred,
          provenance: editProvenance,
        }
        return { ...current, chicken }
      })
    },
    [reports, updateInProduction, updateReport],
  )

  const updateFeedConsumption = useCallback(
    async (id: string, input: FeedConsumptionUpdate): Promise<string | null> => {
      const report = reports.find((item) => item.id === id)
      if (!report) return 'Report not found for this date.'
      if (!localMode) {
        return updateInProduction(report, {
          date: farmDateFromInput(input.date) ?? report.date,
          feedType: input.feedType,
          consumedKg: input.consumedKg,
          remainingStockKg: Math.max(
            0,
            (report.feed.remainingStockKg ?? 0) +
              report.feed.consumedKg -
              input.consumedKg,
          ),
        })
      }
      return updateReport(id, (current) => {
        // The workbook did not record a stock balance. Keep that unknown value
        // instead of silently turning it into zero after an edit.
        const remainingStockKg =
          current.feed.remainingStockKg === null
            ? null
            : Math.max(
                0,
                current.feed.remainingStockKg +
                  current.feed.consumedKg -
                  input.consumedKg,
              )
        return withReportDate(
          {
            ...current,
            feed: {
              ...current.feed,
              feedType: input.feedType,
              consumedKg: input.consumedKg,
              remainingStockKg,
              provenance: editProvenance,
            },
          },
          input.date,
        )
      })
    },
    [reports, updateInProduction, updateReport],
  )

  const updateMortality = useCallback(
    async (id: string, input: MortalityUpdate): Promise<string | null> => {
      const report = reports.find((item) => item.id === id)
      if (!report) return 'Report not found for this date.'
      if (!localMode) {
        return updateInProduction(report, {
          date: farmDateFromInput(input.date) ?? report.date,
          mortality: input.count,
          mortalityAgeBand: input.ageBand,
          mortalityCause: input.cause,
        })
      }
      return updateReport(id, (current) => {
        const chicken = {
          ...current.chicken,
          mortality: input.count,
          mortalityAgeBand: input.ageBand,
          mortalityCause: input.cause,
          closingCount:
            current.chicken.openingCount +
            current.chicken.received -
            input.count -
            current.chicken.soldOrTransferred,
          provenance: editProvenance,
        }
        return withReportDate({ ...current, chicken }, input.date)
      })
    },
    [reports, updateInProduction, updateReport],
  )

  const updateHealthObservation = useCallback(
    async (id: string, input: HealthUpdate): Promise<string | null> => {
      const report = reports.find((item) => item.id === id)
      if (!report) return 'Report not found for this date.'
      if (!localMode) {
        return updateInProduction(report, {
          date: farmDateFromInput(input.date) ?? report.date,
          observation: input.observation,
          actionTaken: input.actionTaken,
          consumptionType: input.consumptionType,
          measurement: input.measurement,
          quantity: input.quantity,
        })
      }
      return updateReport(id, (current) =>
        withReportDate(
          {
            ...current,
            health: {
              ...current.health,
              observation: input.observation,
              actionTaken: input.actionTaken,
              consumptionType: input.consumptionType,
              measurement: input.measurement,
              quantity: input.quantity,
              provenance: editProvenance,
            },
          },
          input.date,
        ),
      )
    },
    [reports, updateInProduction, updateReport],
  )

  const reviewReport = useCallback(
    async (
      id: string,
      decision: 'approved' | 'rejected',
      reason?: string,
    ): Promise<string | null> => {
      const guardError = managerGuard()
      if (guardError) return guardError
      if (decision === 'rejected' && !reason?.trim())
        return 'A reason is required when rejecting a report.'

      const existing = reports.find((report) => report.id === id)
      if (!existing) return 'Report not found.'
      if (existing.status !== 'pending') return 'Only pending reports can be reviewed.'

      if (!localMode) {
        return runMutation(() =>
          farmDataService.submitApproval({
            farmId: farmId ?? '',
            kind: 'daily',
            reportId: id,
            decision,
            reason,
            reviewerName: user.name,
          }),
        )
      }

      const reviewedAt = new Date().toISOString()
      setReports((current) =>
        current.map((report) =>
          report.id === id
            ? {
                ...report,
                status: decision,
                reviewedAt,
                reviewedBy: user.name,
                rejectionReason: decision === 'rejected' ? reason!.trim() : undefined,
              }
            : report,
        ),
      )
      setAuditTrail((current) => [
        {
          id: `audit-${id}-${Date.now()}`,
          reportId: id,
          kind: 'daily',
          decision,
          reason: decision === 'rejected' ? reason!.trim() : undefined,
          reviewerRole: 'manager',
          reviewerName: user.name,
          reviewedAt,
          provenance: reviewProvenance,
        },
        ...current,
      ])
      return null
    },
    [managerGuard, reports, runMutation, farmId, user],
  )

  const reviewWeeklyReport = useCallback(
    async (
      id: string,
      decision: 'approved' | 'rejected',
      reason?: string,
    ): Promise<string | null> => {
      const guardError = managerGuard()
      if (guardError) return guardError
      if (decision === 'rejected' && !reason?.trim())
        return 'A reason is required when rejecting a report.'

      const existing = weeklyReports.find((report) => report.id === id)
      if (!existing) return 'Weekly report not found.'
      if (existing.status !== 'pending')
        return 'Only pending reports can be reviewed.'

      if (!localMode) {
        return runMutation(() =>
          farmDataService.submitApproval({
            farmId: farmId ?? '',
            kind: 'weekly',
            reportId: id,
            decision,
            reason,
            reviewerName: user.name,
          }),
        )
      }

      const reviewedAt = new Date().toISOString()
      setWeeklyReports((current) =>
        current.map((report) =>
          report.id === id
            ? {
                ...report,
                status: decision,
                reviewedAt,
                reviewedBy: user.name,
                rejectionReason:
                  decision === 'rejected' ? reason!.trim() : undefined,
              }
            : report,
        ),
      )
      setAuditTrail((current) => [
        {
          id: `audit-${id}-${Date.now()}`,
          reportId: id,
          kind: 'weekly',
          decision,
          reason: decision === 'rejected' ? reason!.trim() : undefined,
          reviewerRole: 'manager',
          reviewerName: user.name,
          reviewedAt,
          provenance: reviewProvenance,
        },
        ...current,
      ])
      return null
    },
    [managerGuard, weeklyReports, runMutation, farmId, user],
  )

  const updateWeeklyGrowth = useCallback(
    async (id: string, input: WeeklyGrowthUpdate): Promise<string | null> => {
      const guardError = recordEditorGuard()
      if (guardError) return guardError
      const existing = weeklyReports.find((report) => report.id === id)
      if (!existing) return 'Weekly report not found.'
      const historyError = historyEditGuard(existing)
      if (historyError) return historyError

      if (!localMode) {
        return runMutation(() =>
          farmDataService.updateWeeklyGrowth({
            farmId: farmId ?? '',
            reportId: id,
            actorName: user.name,
            actorRole: user.role,
            weekNumber: input.weekNumber,
            date: input.date,
            averageWeight: input.averageWeight,
            weightUnit: input.weightUnit,
            sampleCount: input.sampleCount,
            photoDataUrl: input.photoDataUrl,
            notes: input.notes,
          }),
        )
      }

      setWeeklyReports((current) =>
        current.map((report) =>
          report.id === id
            ? {
                ...report,
                weekNumber: input.weekNumber,
                date: {
                  original: input.date,
                  calendar: 'gregorian',
                  provenance: editProvenance,
                },
                averageWeight: input.averageWeight,
                weightUnit: input.weightUnit,
                sampleCount: input.sampleCount,
                photoDataUrl: input.photoDataUrl,
                notes: input.notes,
                status: 'pending',
                submittedAt: new Date().toISOString(),
                rejectionReason: undefined,
                reviewedAt: undefined,
                reviewedBy: undefined,
              }
            : report,
        ),
      )
      return null
    },
    [recordEditorGuard, historyEditGuard, weeklyReports, runMutation, farmId, user],
  )

  const createWeeklyGrowth = useCallback(
    async (shedId: string, batchId: string): Promise<string | null> => {
      const guardError = farmerGuard()
      if (guardError) {
        setError(guardError)
        return null
      }

      if (!localMode) {
        if (!farmId) {
          setError('No farm is configured for this Supabase project yet.')
          return null
        }
        try {
          const id = await farmDataService.createWeeklyGrowth({
            farmId,
            shedId,
            batchId,
            actorName: user.name,
            actorRole: user.role,
          })
          await load()
          return id
        } catch (cause) {
          setError(errorMessage(cause))
          return null
        }
      }

      const id = `weekly-${shedId}-${batchId}-${Date.now()}`
      const batchWeekly = weeklyReports.filter(
        (report) => report.shedId === shedId && report.batchId === batchId,
      )
      const nextWeek = (batchWeekly.at(-1)?.weekNumber ?? 0) + 1
      const record: WeeklyGrowthRecord = {
        id,
        shedId,
        batchId,
        weekNumber: nextWeek,
        date: {
          original: new Date().toISOString().slice(0, 10),
          calendar: 'gregorian',
          provenance: editProvenance,
        },
        averageWeight: 0,
        weightUnit: 'g',
        sampleCount: 20,
        notes: '',
        farmerName: user?.name ?? 'Farmer',
        status: 'draft',
        provenance: editProvenance,
      }
      setWeeklyReports((current) => [...current, record])
      return id
    },
    [farmerGuard, farmId, load, user, weeklyReports],
  )

  const value = useMemo<FarmDataContextValue>(
    () => ({
      sheds,
      batches,
      reports,
      weeklyReports,
      transactions,
      auditTrail,
      feedInventory,
      maintenanceRecords,
      workbookSource,
      loading,
      error,
      refresh: load,
      saveDraft,
      submitReport,
      reviewReport,
      reviewWeeklyReport,
      updateChickenRecord,
      updateFeedConsumption,
      updateMortality,
      updateHealthObservation,
      updateWeeklyGrowth,
      createWeeklyGrowth,
      canEditRecord,
    }),
    [
      sheds,
      batches,
      reports,
      weeklyReports,
      transactions,
      auditTrail,
      feedInventory,
      maintenanceRecords,
      workbookSource,
      loading,
      error,
      load,
      saveDraft,
      submitReport,
      reviewReport,
      reviewWeeklyReport,
      updateChickenRecord,
      updateFeedConsumption,
      updateMortality,
      updateHealthObservation,
      updateWeeklyGrowth,
      createWeeklyGrowth,
      canEditRecord,
    ],
  )

  return (
    <FarmDataContext.Provider value={value}>
      {children}
    </FarmDataContext.Provider>
  )
}

export function useFarmData() {
  const context = useContext(FarmDataContext)
  if (!context)
    throw new Error('useFarmData must be used inside FarmDataProvider')
  return context
}
