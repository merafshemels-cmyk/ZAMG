import type {
  Batch,
  DailyReport,
  FarmDate,
  FinancialTransaction,
  Shed,
  Provenance,
  WeeklyGrowthRecord,
} from '@/types/farm'
import { ageBandForDays } from '@/lib/farmerOptions'

/**
 * All values in this file are illustrative demo data.
 * They are not transcribed farm history. The source sheets did not provide
 * legible shed/batch identifiers or confirmed financial amounts.
 */
export const demoNotice =
  'Illustrative demo data — not actual farm history. Shed and batch assignments are examples.'

const example: Provenance = {
  kind: 'illustrative',
  reference: 'Created for interface demonstration; not from a source sheet.',
}

const illustrativeDate = (original: string): FarmDate => ({
  original,
  calendar: 'gregorian',
  provenance: example,
})

export const sheds: Shed[] = [
  { id: 'shed-1', name: 'Shed 1', capacityNote: 'Illustrative broiler shed', provenance: example },
  { id: 'shed-2', name: 'Shed 2', capacityNote: 'Illustrative broiler shed', provenance: example },
  { id: 'shed-3', name: 'Shed 3', capacityNote: 'Illustrative broiler shed', provenance: example },
]

export const batches: Batch[] = [
  {
    id: 'batch-1a',
    shedId: 'shed-1',
    name: 'Batch A',
    startDate: illustrativeDate('2026-11-01'),
    status: 'active',
    currentDay: 18,
    birdAgeDays: 45,
    provenance: example,
  },
  {
    id: 'batch-2a',
    shedId: 'shed-2',
    name: 'Batch A',
    startDate: illustrativeDate('2026-11-03'),
    status: 'active',
    currentDay: 3,
    birdAgeDays: 30,
    provenance: example,
  },
  {
    id: 'batch-3a',
    shedId: 'shed-3',
    name: 'Batch A',
    startDate: illustrativeDate('2026-11-05'),
    status: 'active',
    currentDay: 5,
    birdAgeDays: 32,
    provenance: example,
  },
]

type ReportSeed = {
  id: string
  shedId: string
  batchId: string
  date: string
  productionDay?: number
  birdAgeDays?: number
  openingCount: number
  received: number
  mortality: number
  mortalityAgeBand?: string
  mortalityCause?: string
  soldOrTransferred: number
  feedType: string
  feedReceivedKg: number
  feedConsumedKg: number
  remainingStockKg: number
  observation: string
  actionTaken: string
  consumptionType?: string
  measurement?: string
  quantity?: number
  status: DailyReport['status']
  rejectionReason?: string
}

const shed1Mortality = [3, 2, 4, 3, 2, 5, 3, 2, 4, 3, 2, 3, 5, 2, 3, 4, 3, 2]
const shed1FeedReceived = [320, 0, 0, 180, 0, 280, 0, 0, 200, 0, 300, 0, 0, 220, 0, 260, 0, 180]
const shed1Observations = [
  'Chickens settled after placement',
  'Normal activity and appetite',
  'Feed intake steady',
  'Normal activity',
  'Water lines checked',
  'Slightly uneven feed intake',
  'Feeding improved',
  'Normal',
  'No health concerns observed',
  'Routine check completed',
  'Normal activity',
  'Feed intake steady',
  'One bird observed resting',
  'Recovery noted',
  'Normal',
  'Ready for grower feed review',
  'Slightly uneven feed intake',
  'Chickens active; ready for routine weight check',
]
const shed1Actions = [
  'Placement check',
  'Routine check',
  'Checked feeders',
  'Routine check',
  'Checked water lines',
  'Adjusted feeder height',
  'Continued monitoring',
  'Routine check',
  'No action needed',
  'Routine check',
  'Routine check',
  'Checked feeders',
  'Monitored during afternoon check',
  'Continued monitoring',
  'Routine check',
  'Reviewed feed plan',
  'Checked feeders and water lines',
  'Weight check scheduled',
]
const shed1Causes = [
  'Not observed',
  'Not observed',
  'Feed or water issue',
  'Not observed',
  'Not observed',
  'Feed or water issue',
  'Not observed',
  'Not observed',
  'Not observed',
  'Not observed',
  'Not observed',
  'Feed or water issue',
  'Disease signs',
  'Not observed',
  'Not observed',
  'Feed or water issue',
  'Feed or water issue',
  'Not observed',
]

let shed1Stock = 0
const shed1Seeds: ReportSeed[] = shed1Mortality.map((mortality, index) => {
  const day = index + 1
  const previousMortality = shed1Mortality
    .slice(0, index)
    .reduce((sum, value) => sum + value, 0)
  const feedReceivedKg = shed1FeedReceived[index]
  const feedConsumedKg = 68 + day * 2
  shed1Stock += feedReceivedKg - feedConsumedKg

  return {
    id: `report-h1-d${day}`,
    shedId: 'shed-1',
    batchId: 'batch-1a',
    date: `2026-11-${String(day).padStart(2, '0')}`,
    productionDay: day,
    birdAgeDays: 27 + day,
    openingCount: 1250 - previousMortality,
    received: 0,
    mortality,
    mortalityAgeBand: ageBandForDays(27 + day),
    mortalityCause: shed1Causes[index],
    soldOrTransferred: 0,
    feedType: day <= 10 ? 'Broiler starter' : 'Broiler grower',
    feedReceivedKg,
    feedConsumedKg,
    remainingStockKg: shed1Stock,
    observation: shed1Observations[index],
    actionTaken: shed1Actions[index],
    consumptionType: index % 3 === 0 ? 'Medicine' : 'Vitamin',
    measurement: index % 3 === 0 ? 'ml' : 'tablet',
    quantity: index % 3 === 0 ? 10 : 2,
    status: day === 18 ? 'draft' : day === 17 ? 'pending' : 'approved',
  }
})

const reportSeeds: ReportSeed[] = [
  ...shed1Seeds,
  { id: 'report-h2-d1', shedId: 'shed-2', batchId: 'batch-2a', date: '2026-11-20', productionDay: 1, birdAgeDays: 28, openingCount: 980, received: 60, mortality: 5, mortalityAgeBand: '22–28 days', mortalityCause: 'Not observed', soldOrTransferred: 0, feedType: 'Broiler starter', feedReceivedKg: 200, feedConsumedKg: 70, remainingStockKg: 130, observation: 'Slight uneven feed intake', actionTaken: 'Checked feeders and water lines', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'approved' },
  { id: 'report-h2-d2', shedId: 'shed-2', batchId: 'batch-2a', date: '2026-11-21', productionDay: 2, birdAgeDays: 29, openingCount: 1035, received: 0, mortality: 6, mortalityAgeBand: '29–35 days', mortalityCause: 'Feed or water issue', soldOrTransferred: 0, feedType: 'Broiler starter', feedReceivedKg: 0, feedConsumedKg: 74, remainingStockKg: 56, observation: 'Improved feed intake', actionTaken: 'Continued monitoring', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'approved' },
  { id: 'report-h2-d3', shedId: 'shed-2', batchId: 'batch-2a', date: '2026-11-22', productionDay: 3, birdAgeDays: 30, openingCount: 1029, received: 0, mortality: 9, mortalityAgeBand: '29–35 days', mortalityCause: 'Disease signs', soldOrTransferred: 0, feedType: 'Broiler grower', feedReceivedKg: 250, feedConsumedKg: 78, remainingStockKg: 228, observation: 'Higher mortality than usual', actionTaken: 'Vet called for review', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'rejected', rejectionReason: 'Please attach the health note from the vet before approval.' },
  { id: 'report-h3-d1', shedId: 'shed-3', batchId: 'batch-3a', date: '2026-11-20', productionDay: 1, birdAgeDays: 28, openingCount: 1450, received: 0, mortality: 3, mortalityAgeBand: '22–28 days', mortalityCause: 'Not observed', soldOrTransferred: 0, feedType: 'Broiler starter', feedReceivedKg: 320, feedConsumedKg: 98, remainingStockKg: 222, observation: 'Normal', actionTaken: 'Routine check', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'approved' },
  { id: 'report-h3-d2', shedId: 'shed-3', batchId: 'batch-3a', date: '2026-11-21', productionDay: 2, birdAgeDays: 29, openingCount: 1447, received: 0, mortality: 4, mortalityAgeBand: '29–35 days', mortalityCause: 'Not observed', soldOrTransferred: 25, feedType: 'Broiler starter', feedReceivedKg: 0, feedConsumedKg: 101, remainingStockKg: 121, observation: 'Normal', actionTaken: 'Routine check', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'pending' },
  { id: 'report-h3-d3', shedId: 'shed-3', batchId: 'batch-3a', date: '2026-11-22', productionDay: 3, birdAgeDays: 30, openingCount: 1418, received: 0, mortality: 0, mortalityAgeBand: '29–35 days', mortalityCause: 'Not observed', soldOrTransferred: 0, feedType: 'Broiler grower', feedReceivedKg: 280, feedConsumedKg: 104, remainingStockKg: 297, observation: 'Not yet checked', actionTaken: 'Pending evening check', consumptionType: 'Vitamin', measurement: 'ml', quantity: 5, status: 'draft' },
]

export const initialDailyReports: DailyReport[] = reportSeeds.map((seed) => {
  const closingCount =
    seed.openingCount + seed.received - seed.mortality - seed.soldOrTransferred
  const date = illustrativeDate(seed.date)

  return {
    id: seed.id,
    shedId: seed.shedId,
    batchId: seed.batchId,
    date,
    productionDay: seed.productionDay,
    birdAgeDays: seed.birdAgeDays,
    farmerName: 'Farmer (demo)',
    status: seed.status,
    rejectionReason: seed.rejectionReason,
    submittedAt: seed.status === 'draft' ? undefined : `${seed.date}T08:00:00`,
    reviewedAt: seed.status === 'approved' || seed.status === 'rejected' ? `${seed.date}T16:00:00` : undefined,
    reviewedBy: seed.status === 'approved' || seed.status === 'rejected' ? 'Manager (demo)' : undefined,
    provenance: example,
    chicken: {
      id: `${seed.id}-chickens`,
      shedId: seed.shedId,
      batchId: seed.batchId,
      date,
      openingCount: seed.openingCount,
      received: seed.received,
      mortality: seed.mortality,
      mortalityAgeBand: seed.mortalityAgeBand ?? ageBandForDays(seed.birdAgeDays),
      mortalityCause: seed.mortalityCause ?? 'Not observed',
      soldOrTransferred: seed.soldOrTransferred,
      closingCount,
      provenance: example,
    },
    feed: {
      id: `${seed.id}-feed`,
      shedId: seed.shedId,
      batchId: seed.batchId,
      date,
      feedType: seed.feedType,
      receivedKg: seed.feedReceivedKg,
      consumedKg: seed.feedConsumedKg,
      remainingStockKg: seed.remainingStockKg,
      provenance: example,
    },
    health: {
      id: `${seed.id}-health`,
      shedId: seed.shedId,
      batchId: seed.batchId,
      date,
      observation: seed.observation,
      actionTaken: seed.actionTaken,
      consumptionType: seed.consumptionType ?? 'Vitamin',
      measurement: seed.measurement ?? 'ml',
      quantity: seed.quantity ?? 0,
      provenance: example,
    },
  }
})

/**
 * The sheets do not confirm currency symbols or amounts. These transactions are
 * separate illustrative examples, never presented as historical farm records.
 */
export const initialFinancialTransactions: FinancialTransaction[] = [
  { id: 'fin-1', date: illustrativeDate('2026-11-20'), kind: 'expense', category: 'feed', description: 'Feed purchase — example', amountEtb: 18500, provenance: example },
  { id: 'fin-2', date: illustrativeDate('2026-11-20'), kind: 'income', category: 'sales', description: 'Broiler sale — example', amountEtb: 42000, provenance: example },
  { id: 'fin-3', date: illustrativeDate('2026-11-21'), kind: 'expense', category: 'medicine', description: 'Medicine purchase — example', amountEtb: 3200, provenance: example },
  { id: 'fin-4', date: illustrativeDate('2026-11-21'), kind: 'expense', category: 'other', description: 'Transport — example', amountEtb: 1500, provenance: example },
  { id: 'fin-5', date: illustrativeDate('2026-11-22'), kind: 'expense', category: 'feed', description: 'Feed purchase — example', amountEtb: 21000, provenance: example },
  { id: 'fin-6', date: illustrativeDate('2026-11-22'), kind: 'income', category: 'sales', description: 'Broiler sale — example', amountEtb: 38500, provenance: example },
]

export const initialWeeklyGrowthRecords: WeeklyGrowthRecord[] = [
  {
    id: 'weekly-h1-w1',
    shedId: 'shed-1',
    batchId: 'batch-1a',
    weekNumber: 1,
    date: illustrativeDate('2026-11-07'),
    averageWeight: 180,
    weightUnit: 'g',
    sampleCount: 20,
    notes: 'Uniform growth across sampled chickens.',
    farmerName: 'Farmer (demo)',
    status: 'approved',
    submittedAt: '2026-11-07T08:00:00',
    reviewedAt: '2026-11-07T16:00:00',
    reviewedBy: 'Manager (demo)',
    provenance: example,
  },
  {
    id: 'weekly-h1-w2',
    shedId: 'shed-1',
    batchId: 'batch-1a',
    weekNumber: 2,
    date: illustrativeDate('2026-11-14'),
    averageWeight: 420,
    weightUnit: 'g',
    sampleCount: 20,
    notes: 'Weight gain on track.',
    farmerName: 'Farmer (demo)',
    status: 'pending',
    submittedAt: '2026-11-14T08:00:00',
    provenance: example,
  },
]

export const initialAuditTrail = [
  ...initialDailyReports
    .filter((report) => report.status === 'approved' || report.status === 'rejected')
    .map((report) => ({
      id: `audit-${report.id}`,
      reportId: report.id,
      kind: 'daily' as const,
      decision: report.status as 'approved' | 'rejected',
      reason: report.rejectionReason,
      reviewerRole: 'manager' as const,
      reviewedAt: report.reviewedAt ?? `${report.date.original}T16:00:00`,
      provenance: example,
    })),
  ...initialWeeklyGrowthRecords
    .filter((report) => report.status === 'approved' || report.status === 'rejected')
    .map((report) => ({
      id: `audit-${report.id}`,
      reportId: report.id,
      kind: 'weekly' as const,
      decision: report.status as 'approved' | 'rejected',
      reason: report.rejectionReason,
      reviewerRole: 'manager' as const,
      reviewedAt: report.reviewedAt ?? `${report.date.original}T16:00:00`,
      provenance: example,
    })),
]
