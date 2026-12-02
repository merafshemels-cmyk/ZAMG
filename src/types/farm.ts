export type Calendar = 'ethiopian' | 'gregorian' | 'unspecified'

export type Provenance =
  | { kind: 'illustrative'; reference?: string }
  | { kind: 'farm-record'; reference?: string }
  | { kind: 'unverified-source'; sheet: string; row?: number }
  | { kind: 'verified-source'; sheet: string; row?: number }

export type FarmDate = {
  /** Exact text from the source or exact illustrative label. Never silently converted. */
  original: string
  calendar: Calendar
  provenance: Provenance
}

export type ReportStatus = 'draft' | 'pending' | 'approved' | 'rejected'

export type Shed = {
  id: string
  name: string
  capacityNote: string
  provenance: Provenance
}

export type Batch = {
  id: string
  shedId: string
  name: string
  startDate: FarmDate
  status: 'active' | 'completed' | 'archived' | 'illustrative'
  /** Illustrative production day shown in the farmer workspace. */
  currentDay?: number
  /** Illustrative bird age shown in the farmer workspace. */
  birdAgeDays?: number
  provenance: Provenance
}

export type ChickenRecord = {
  id: string
  shedId: string
  batchId: string
  date: FarmDate
  openingCount: number
  received: number
  mortality: number
  /** Quick-entry details: bird age band and recorded cause of death. */
  mortalityAgeBand?: string
  mortalityCause?: string
  soldOrTransferred: number
  closingCount: number
  provenance: Provenance
}

export type FeedRecord = {
  id: string
  shedId: string
  batchId: string
  date: FarmDate
  feedType: string
  receivedKg: number
  consumedKg: number
  /** null means the source did not record a stock balance — never assume zero. */
  remainingStockKg: number | null
  /** Exact feed remark from the source, when present. */
  remark?: string
  provenance: Provenance
}

export type HealthObservation = {
  id: string
  shedId: string
  batchId: string
  date: FarmDate
  /** Vitamin or medicine consumption given on this day. */
  consumptionType: string
  measurement: string
  quantity: number
  /** Free-text source values for historical medicine entries that are not numeric. */
  sourceMeasurementText?: string
  sourceDosageText?: string
  observation: string
  actionTaken: string
  provenance: Provenance
}

export type DailyReport = {
  id: string
  shedId: string
  batchId: string
  date: FarmDate
  /** Illustrative production day and bird age for this record. */
  productionDay?: number
  birdAgeDays?: number
  farmerName: string
  status: ReportStatus
  chicken: ChickenRecord
  feed: FeedRecord
  health: HealthObservation
  rejectionReason?: string
  submittedAt?: string
  reviewedAt?: string
  reviewedBy?: string
  isHistorical?: boolean
  sourceFile?: string
  sourceSheet?: string
  sourceRow?: number
  sourceReference?: string
  provenance: Provenance
}

export type WeeklyGrowthRecord = {
  id: string
  shedId: string
  batchId: string
  weekNumber: number
  date: FarmDate
  averageWeight: number
  weightUnit: 'g' | 'kg'
  sampleCount: number
  photoDataUrl?: string
  notes: string
  farmerName: string
  status: ReportStatus
  rejectionReason?: string
  submittedAt?: string
  reviewedAt?: string
  reviewedBy?: string
  isHistorical?: boolean
  sourceFile?: string
  sourceSheet?: string
  sourceRow?: number
  sourceReference?: string
  provenance: Provenance
}

export type FinancialTransaction = {
  id: string
  date: FarmDate
  kind: 'income' | 'expense'
  category: 'sales' | 'feed' | 'medicine' | 'other'
  description: string
  amountEtb: number
  provenance: Provenance
}

export type ReviewAudit = {
  id: string
  reportId: string
  kind: 'daily' | 'weekly'
  decision: 'approved' | 'rejected'
  reason?: string
  reviewerRole: 'farmer' | 'manager' | 'owner' | 'historical'
  reviewerName?: string
  reviewedAt: string
  provenance: Provenance
}

/** Feed ingredient receipt from the `ግብዓት` sheet. */
export type FeedInventoryRecord = {
  id: string
  farmId: string
  feedType: string
  unitLabel: string
  previousQuantity: number | null
  newQuantity: number | null
  totalQuantity: number | null
  /** Populated only when the source unit is unambiguously kg. */
  quantityKg: number | null
  receiptDate: FarmDate
  remark?: string
  operatorName: string
  isHistorical: boolean
  sourceFile: string
  sourceSheet: string
  sourceRow: number
  sourceReference: string
  provenance: Provenance
}

/** Feed-machine or other task from the maintenance sheet. */
export type MaintenanceRecord = {
  id: string
  farmId: string
  category: 'feed_machine' | 'other'
  itemNumber: string
  description: string
  remark?: string
  operatorName: string
  isHistorical: boolean
  sourceFile: string
  sourceSheet: string
  sourceRow: number
  sourceReference: string
  provenance: Provenance
}

export type WorkbookSource = {
  kind: 'excel-workbook'
  fileName: string
  includedSheets: string[]
  excludedSheets: string[]
  note: string
}

/** Complete in-memory view used by both the workbook and Supabase modes. */
export type FarmSnapshot = {
  farmId: string | null
  sheds: Shed[]
  batches: Batch[]
  reports: DailyReport[]
  weeklyReports: WeeklyGrowthRecord[]
  transactions: FinancialTransaction[]
  auditTrail: ReviewAudit[]
  feedInventory: FeedInventoryRecord[]
  maintenanceRecords: MaintenanceRecord[]
  workbook?: WorkbookSource
}
