import type {
  AuditRow,
  ConsumptionRow,
  DailyReportRow,
  FinancialTransactionRow,
  FlockRow,
  HealthRow,
  MortalityRow,
  PoultryBatchRow,
  WeeklyGrowthRow,
  ChickenHouseRow,
} from '@/schemas/database'
import { numeric } from '@/schemas/database'
import type {
  Batch,
  DailyReport,
  FarmDate,
  FinancialTransaction,
  Provenance,
  ReviewAudit,
  Shed,
  WeeklyGrowthRecord,
} from '@/types/farm'

type SourceInfo = {
  source_file?: string | null
  source_sheet?: string | null
  source_row?: number | null
  source_reference?: string | null
}

export function provenanceFromSource(source: SourceInfo = {}): Provenance {
  if (source.source_sheet) {
    return {
      kind: 'verified-source',
      sheet: source.source_sheet,
      row: source.source_row ?? undefined,
    }
  }
  if (source.source_reference?.includes(' › ')) {
    return { kind: 'unverified-source', sheet: source.source_reference }
  }
  if (source.source_reference || source.source_file) {
    return {
      kind: 'farm-record',
      reference: source.source_reference ?? source.source_file ?? undefined,
    }
  }
  return { kind: 'farm-record', reference: 'Stored in the farm database.' }
}

function farmDate(
  original: string | null | undefined,
  calendar: FarmDate['calendar'],
  source: SourceInfo,
): FarmDate {
  return {
    original: original?.trim() || 'Date not recorded',
    calendar,
    provenance: provenanceFromSource(source),
  }
}

export function mapShed(row: ChickenHouseRow): Shed {
  return {
    id: row.id,
    name: row.name,
    capacityNote: row.capacity_note,
    provenance: provenanceFromSource(row),
  }
}

export function mapBatch(row: PoultryBatchRow): Batch {
  const start = row.start_date_original ?? row.start_date ?? 'Start date not recorded'
  return {
    id: row.id,
    shedId: row.chicken_house_id,
    name: row.name,
    startDate: farmDate(start, row.start_date_calendar ?? 'unspecified', row),
    status: row.status,
    provenance: provenanceFromSource(row),
  }
}

export type DailyReportChildren = {
  flock?: FlockRow
  mortality?: MortalityRow
  consumption?: ConsumptionRow
  health?: HealthRow
}

export function mapDailyReport(
  row: DailyReportRow,
  children: DailyReportChildren,
): DailyReport {
  const date = farmDate(row.record_date_original, row.record_date_calendar, row)
  const openingCount = numeric(children.flock?.opening_count ?? 0)
  const received = numeric(children.flock?.received ?? 0)
  const sold =
    numeric(children.flock?.sold ?? 0) + numeric(children.flock?.transfers_out ?? 0)
  const mortality = numeric(children.mortality?.mortality_count ?? 0)
  const closingCount = numeric(
    children.flock?.closing_count ?? openingCount + received - mortality - sold,
  )
  const provenance = provenanceFromSource(row)

  return {
    id: row.id,
    shedId: row.chicken_house_id,
    batchId: row.poultry_batch_id,
    date,
    productionDay: row.production_day ?? undefined,
    birdAgeDays: row.bird_age_days ?? undefined,
    farmerName: row.farmer_name,
    status: row.status,
    chicken: {
      id: children.flock?.id ?? `${row.id}-chickens`,
      shedId: row.chicken_house_id,
      batchId: row.poultry_batch_id,
      date,
      openingCount,
      received,
      mortality,
      mortalityAgeBand: children.mortality?.age_band ?? undefined,
      mortalityCause: children.mortality?.cause ?? undefined,
      soldOrTransferred: sold,
      closingCount,
      provenance,
    },
    feed: {
      id: children.consumption?.id ?? `${row.id}-feed`,
      shedId: row.chicken_house_id,
      batchId: row.poultry_batch_id,
      date,
      feedType: children.consumption?.feed_type ?? 'Feed not recorded',
      receivedKg: numeric(children.consumption?.received_kg ?? 0),
      consumedKg: numeric(children.consumption?.consumed_kg ?? 0),
      // Preserve "not recorded" as null instead of inventing a zero balance.
      remainingStockKg: children.consumption?.remaining_stock_kg ?? null,
      remark: children.consumption?.remark ?? undefined,
      provenance,
    },
    health: {
      id: children.health?.id ?? `${row.id}-health`,
      shedId: row.chicken_house_id,
      batchId: row.poultry_batch_id,
      date,
      consumptionType: children.health?.consumption_type ?? 'None',
      measurement:
        children.health?.measurement_text ?? children.health?.measurement ?? '',
      quantity: numeric(children.health?.quantity ?? 0),
      sourceMeasurementText: children.health?.measurement_text ?? undefined,
      sourceDosageText: children.health?.dosage_text ?? undefined,
      observation: children.health?.observation ?? '',
      actionTaken: children.health?.action_taken ?? '',
      provenance,
    },
    rejectionReason: row.rejection_reason ?? undefined,
    submittedAt: row.submitted_at ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    reviewedBy: row.reviewed_by_name ?? undefined,
    isHistorical: row.is_historical,
    sourceFile: row.source_file ?? undefined,
    sourceSheet: row.source_sheet ?? undefined,
    sourceRow: row.source_row ?? undefined,
    sourceReference: row.source_reference ?? undefined,
    provenance,
  }
}

export function mapWeeklyGrowth(row: WeeklyGrowthRow): WeeklyGrowthRecord {
  const provenance = provenanceFromSource(row)
  return {
    id: row.id,
    shedId: row.chicken_house_id,
    batchId: row.poultry_batch_id,
    weekNumber: row.week_number,
    date: farmDate(row.record_date_original, row.record_date_calendar, row),
    averageWeight: numeric(row.average_weight),
    weightUnit: row.weight_unit,
    sampleCount: numeric(row.sample_count),
    photoDataUrl: row.photo_url ?? undefined,
    notes: row.notes,
    farmerName: row.farmer_name,
    status: row.status,
    rejectionReason: row.rejection_reason ?? undefined,
    submittedAt: row.submitted_at ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    reviewedBy: row.reviewed_by_name ?? undefined,
    isHistorical: row.is_historical,
    sourceFile: row.source_file ?? undefined,
    sourceSheet: row.source_sheet ?? undefined,
    sourceRow: row.source_row ?? undefined,
    sourceReference: row.source_reference ?? undefined,
    provenance,
  }
}

export function mapFinancialTransaction(
  row: FinancialTransactionRow,
): FinancialTransaction {
  return {
    id: row.id,
    date: farmDate(
      row.transaction_date_original,
      row.transaction_date_calendar,
      row,
    ),
    kind: row.kind,
    category: row.category,
    description: row.description,
    amountEtb: numeric(row.amount_etb),
    provenance: provenanceFromSource(row),
  }
}

export function isDecisionAudit(row: AuditRow): boolean {
  return (
    row.action === 'historical_import' ||
    row.action.endsWith('_approved') ||
    row.action.endsWith('_rejected')
  )
}

export function mapAuditRow(row: AuditRow): ReviewAudit {
  const details = row.details ?? {}
  const rawReason = details.reason
  const rawReviewer = details.reviewer_name
  const decision = row.action.endsWith('_rejected') ? 'rejected' : 'approved'
  const kind: ReviewAudit['kind'] =
    row.entity_type === 'weekly_growth_record' || row.action.startsWith('weekly_growth')
      ? 'weekly'
      : 'daily'
  const reviewerRole: ReviewAudit['reviewerRole'] =
    row.actor_role ?? (row.is_historical ? 'historical' : 'manager')

  return {
    id: row.id,
    reportId: row.entity_id ?? 'unknown',
    kind,
    decision,
    reason:
      typeof rawReason === 'string' && rawReason.trim() ? rawReason : undefined,
    reviewerRole,
    reviewerName: row.actor_name || (typeof rawReviewer === 'string' ? rawReviewer : undefined),
    reviewedAt: row.created_at,
    provenance: row.source_reference
      ? { kind: 'verified-source', sheet: row.source_reference }
      : { kind: 'farm-record', reference: row.action },
  }
}
