import { CalendarDays, Clock3 } from 'lucide-react'
import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { demoNotice } from '@/data/demoFarmData'
import {
  daysBetween,
  formatGregorianDateForEthiopian,
  todayISO,
} from '@/lib/ethiopianCalendar'
import { statusLabels } from '@/lib/farmSelectors'
import { dataSource } from '@/lib/supabase'
import type { Provenance, ReportStatus } from '@/types/farm'
import { cn } from '@/lib/utils'

/** Date the current batch of chickens leaves the farm (Gregorian). */
export const BATCH_END_DATE = '2027-01-07'

/** Small label showing remaining days until the chickens leave. */
export function TimeLeftBadge({
  targetDate = BATCH_END_DATE,
  className,
}: {
  targetDate?: string
  className?: string
}) {
  const days = daysBetween(todayISO(), targetDate)
  return (
    <Badge
      variant={days <= 7 ? 'destructive' : days <= 30 ? 'warning' : 'outline'}
      className={cn('shrink-0 gap-1', className)}
    >
      <Clock3 className="size-3" aria-hidden="true" />
      {days > 0 ? `${days} days left` : days === 0 ? 'Today' : `${Math.abs(days)} days over`}
    </Badge>
  )
}

/** Prominent countdown card for the top-left of the farmer pages. */
export function BatchCountdownCard({
  targetDate = BATCH_END_DATE,
  className,
}: {
  targetDate?: string
  className?: string
}) {
  const today = todayISO()
  const daysLeft = daysBetween(today, targetDate)
  const ethiopianDate = formatGregorianDateForEthiopian(targetDate)
  const startDate = '2026-11-01'
  const totalDays = Math.max(1, daysBetween(startDate, targetDate))
  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(startDate, today)))
  const progress = Math.round((elapsed / totalDays) * 100)

  const statusLabel =
    daysLeft > 0
      ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
      : daysLeft === 0
        ? 'Leaves today'
        : 'Batch ended'

  return (
    <div
      className={cn(
        'w-[160px] max-w-full shrink-0 justify-self-start overflow-hidden rounded-md border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-white',
        className,
      )}
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <CalendarDays className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-none text-emerald-950">{statusLabel}</p>
          <p className="mt-0.5 truncate text-[11px] leading-none text-muted-foreground">{ethiopianDate}</p>
        </div>
      </div>
      <div
        className="h-0.5 w-full bg-emerald-100"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Batch ${progress}% complete`}
      >
        <div
          className="h-full bg-emerald-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}

export function DataSourceBanner({ className }: { className?: string }) {
  // Workbook data is the normal source now, so no warning banner is needed.
  if (dataSource !== 'demo') return null
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border border-[#e5d9a8] bg-[#fffbeb] p-3 text-sm text-[#854d0e]',
        className,
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{demoNotice}</span>
    </div>
  )
}

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  if (provenance.kind === 'illustrative') {
    return <Badge variant="warning">Example</Badge>
  }
  if (provenance.kind === 'farm-record') {
    return <Badge variant="outline">Farm record</Badge>
  }
  if (provenance.kind === 'unverified-source') {
    return <Badge variant="outline">Unverified</Badge>
  }
  return <Badge variant="success">From sheet</Badge>
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const variant =
    status === 'approved'
      ? 'success'
      : status === 'rejected'
        ? 'destructive'
        : status === 'pending'
          ? 'warning'
          : 'secondary'
  return <Badge variant={variant}>{statusLabels[status]}</Badge>
}

export function StatCard({
  title,
  value,
  note,
}: {
  title: string
  value: string
  note: string
}) {
  return (
    <Card className="group relative animate-rise overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-primary transition-transform duration-300 group-hover:scale-x-100"
      />
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight transition-colors group-hover:text-emerald-900">
          {value}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  )
}
