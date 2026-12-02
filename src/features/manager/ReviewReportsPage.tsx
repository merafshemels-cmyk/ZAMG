import { useMemo, useState } from 'react'
import { AlertCircle, Bell, CheckCircle2, Clock3, XCircle } from 'lucide-react'

import { BatchCountdownCard, DataSourceBanner, PageHeader, StatusBadge } from '@/components/farm-ui'
import { FarmOverviewCards } from '@/components/FarmOverviewCards'
import {
  RecordSectionCard,
  type SectionKey,
} from '@/components/record-section-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'
import {
  batchName,
  reportsByStatus,
  shedName,
  weeklyReportsByStatus,
} from '@/lib/farmSelectors'
import { sectionMeta } from '@/lib/recordSectionMeta'
import type { DailyReport } from '@/types/farm'

export function ReviewReportsPage() {
  const {
    reports,
    weeklyReports,
    sheds,
    batches,
    auditTrail,
    reviewReport,
    reviewWeeklyReport,
  } = useFarmData()
  const pending = reportsByStatus(reports, 'pending')
  const pendingWeekly = weeklyReportsByStatus(weeklyReports, 'pending')
  const pendingTotal = pending.length + pendingWeekly.length

  const [todayKey] = useState(() => new Date().toISOString().slice(0, 10))
  const allReports = [...reports, ...weeklyReports]
  const approvedToday = allReports.filter(
    (r) => r.status === 'approved' && r.reviewedAt?.slice(0, 10) === todayKey,
  ).length
  const rejectedToday = allReports.filter(
    (r) => r.status === 'rejected' && r.reviewedAt?.slice(0, 10) === todayKey,
  ).length
  const approvedTotal = reportsByStatus(reports, 'approved').length + weeklyReportsByStatus(weeklyReports, 'approved').length
  const rejectedTotal = reportsByStatus(reports, 'rejected').length + weeklyReportsByStatus(weeklyReports, 'rejected').length

  const latestReview = useMemo(() => {
    const sorted = [...auditTrail].sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt))
    return sorted[0] ?? null
  }, [auditTrail])
  const [openSections, setOpenSections] = useState<
    Record<string, SectionKey | null>
  >({})
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function toggleSection(id: string, section: SectionKey) {
    setOpenSections((current) => ({
      ...current,
      [id]: current[id] === section ? null : section,
    }))
  }

  async function handleReview(id: string, decision: 'approved' | 'rejected') {
    setMessage(null)
    setError(null)
    const result = await reviewReport(id, decision, reasons[id])
    if (result) setError(result)
    else {
      setMessage(
        decision === 'approved'
          ? "Report approved and stored in the owner's approved data."
          : 'Report rejected. The reason has been recorded in the audit trail.',
      )
      setReasons((current) => ({ ...current, [id]: '' }))
    }
  }

  async function handleWeeklyReview(id: string, decision: 'approved' | 'rejected') {
    setMessage(null)
    setError(null)
    const result = await reviewWeeklyReport(id, decision, reasons[id])
    if (result) setError(result)
    else {
      setMessage(
        decision === 'approved'
          ? "Weekly growth check approved and stored in the owner's approved data."
          : 'Weekly growth check rejected. The reason has been recorded in the audit trail.',
      )
      setReasons((current) => ({ ...current, [id]: '' }))
    }
  }

  function approveButton(report: DailyReport, section: SectionKey) {
    return (
      <Button
        type="button"
        size="icon"
        aria-label={`Approve report for ${ethioDate(report.date)}`}
        title="Approve this whole report"
        className={sectionMeta[section].plusClass}
        onClick={() => void handleReview(report.id, 'approved')}
      >
        <CheckCircle2 aria-hidden="true" />
      </Button>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review reports"
        description="Daily farm cards and weekly growth checks awaiting your approval. Approve to store in owner data, or reject with a reason."
      />
      <DataSourceBanner />
      <FarmOverviewCards />
      <div className="grid gap-4 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <BatchCountdownCard />
      </div>

      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle>Today's review summary</CardTitle>
          <p className="text-sm text-muted-foreground">
            Overview of report review activity for {ethioDate(todayKey)}.
          </p>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-white p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-emerald-800">Pending</p>
                <Clock3 className="size-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xl font-semibold text-emerald-950">{pendingTotal}</p>
              <p className="text-xs text-emerald-700">Awaiting review</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-white p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-emerald-800">Approved</p>
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xl font-semibold text-emerald-950">{approvedTotal}</p>
              <p className="text-xs text-emerald-700">{approvedToday} approved today</p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-red-800">Rejected</p>
                <XCircle className="size-4 text-red-600" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xl font-semibold text-red-950">{rejectedTotal}</p>
              <p className="text-xs text-red-700">{rejectedToday} rejected today</p>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-sm font-medium">Latest review</p>
            {latestReview ? (
              <div className="mt-2 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-foreground">
                    {latestReview.kind === 'weekly' ? 'Weekly growth check' : 'Daily report'}{' '}
                    <span className={latestReview.decision === 'approved' ? 'text-emerald-700' : 'text-red-700'}>
                      {latestReview.decision}
                    </span>
                  </p>
                  <p className="text-muted-foreground">
                    By {latestReview.reviewerName || 'Manager'}
                    {latestReview.reason ? ` · Reason: ${latestReview.reason}` : ''}
                  </p>
                </div>
                <p className="shrink-0 text-xs text-muted-foreground">
                  {ethioDate(latestReview.reviewedAt)}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No review decisions recorded yet.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {pendingTotal > 0 ? (
        <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-medium text-primary">
          <Bell className="size-4 shrink-0" aria-hidden="true" />
          {pendingTotal === 1
            ? '1 farmer submission awaiting your approval.'
            : `${pendingTotal} farmer submissions awaiting your approval.`}
          <Badge variant="destructive" className="ml-auto shrink-0">
            Approval required
          </Badge>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
      {message ? (
        <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm font-medium text-primary" role="status">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      ) : null}

      {pendingTotal === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No reports awaiting review</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Pending farmer submissions will appear here.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {pending.map((report) => {
            const batchReports = reports
              .filter(
                (item) =>
                  item.shedId === report.shedId && item.batchId === report.batchId,
              )
              .sort((a, b) =>
                (a.productionDay ?? 0) !== (b.productionDay ?? 0)
                  ? (a.productionDay ?? 0) - (b.productionDay ?? 0)
                  : (toGregorianISO(a.date) ?? a.date.original).localeCompare(
                      toGregorianISO(b.date) ?? b.date.original,
                    ),
              )
            const healthHistory = batchReports.slice(-18)
            const open = openSections[report.id] ?? null

            return (
              <div key={report.id} className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">
                      {shedName(report.shedId, sheds)} ·{' '}
                      {batchName(report.batchId, batches)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {ethioDate(report.date)} · submitted by {report.farmerName}
                    </p>
                  </div>
                  <Badge variant="destructive">Approval required</Badge>
                </div>

                <RecordSectionCard
                  section="feed"
                  summaryValue={`${report.feed.consumedKg} kg used today`}
                  summaryNote={`${report.feed.feedType} · ${
                    report.feed.remainingStockKg === null
                      ? 'stock not recorded'
                      : `${report.feed.remainingStockKg} kg left`
                  }`}
                  open={open === 'feed'}
                  onToggle={() => toggleSection(report.id, 'feed')}
                  action={approveButton(report, 'feed')}
                  collapsedText="Open History to view the consumption records."
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Day</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Received</TableHead>
                        <TableHead>Consumed</TableHead>
                        <TableHead>Stock</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batchReports.slice(-8).map((item) => (
                        <TableRow key={item.feed.id}>
                          <TableCell>{item.productionDay ?? '—'}</TableCell>
                          <TableCell className="whitespace-nowrap">{ethioDate(item.date)}</TableCell>
                          <TableCell>{item.feed.feedType}</TableCell>
                          <TableCell>{item.feed.receivedKg} kg</TableCell>
                          <TableCell>{item.feed.consumedKg} kg</TableCell>
                          <TableCell>
                            {item.feed.remainingStockKg === null
                              ? '—'
                              : `${item.feed.remainingStockKg} kg`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </RecordSectionCard>

                <RecordSectionCard
                  section="health"
                  summaryValue="Vitamin or medicine given today"
                  summaryNote={`Type ${report.health.consumptionType} · Measurement ${report.health.measurement} · How many ${report.health.quantity}`}
                  open={open === 'health'}
                  onToggle={() => toggleSection(report.id, 'health')}
                  action={approveButton(report, 'health')}
                  collapsedText="Open History to view the vitamin and medicine records."
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium">
                        Vitamin and medicine history — last {healthHistory.length} days
                      </p>
                      <span className="text-xs text-muted-foreground">
                        Read-only history — approval applies to the whole report
                      </span>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Day</TableHead>
                          <TableHead>Date as entered</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Measurement</TableHead>
                          <TableHead>Source dosage</TableHead>
                          <TableHead>Numeric qty</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {healthHistory.map((item) => (
                          <TableRow key={item.health.id}>
                            <TableCell className="font-medium">
                              {item.productionDay ?? ethioDate(item.date)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">{ethioDate(item.date)}</TableCell>
                            <TableCell>{item.health.consumptionType}</TableCell>
                            <TableCell>
                              {item.health.sourceMeasurementText ?? item.health.measurement}
                            </TableCell>
                            <TableCell>{item.health.sourceDosageText ?? '—'}</TableCell>
                            <TableCell>{item.health.quantity || '—'}</TableCell>
                            <TableCell><StatusBadge status={item.status} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </RecordSectionCard>

                <RecordSectionCard
                  section="mortality"
                  summaryValue={`${report.chicken.mortality} chickens died`}
                  summaryNote={`${report.chicken.mortalityAgeBand ?? 'Age not set'} · ${report.chicken.mortalityCause ?? 'Cause not set'}`}
                  open={open === 'mortality'}
                  onToggle={() => toggleSection(report.id, 'mortality')}
                  action={approveButton(report, 'mortality')}
                  collapsedText="Open History to view the mortality records."
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Day</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Age</TableHead>
                        <TableHead>Died</TableHead>
                        <TableHead>Cause</TableHead>
                        <TableHead>Closing</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batchReports.slice(-8).map((item) => (
                        <TableRow key={`${item.id}-mortality`}>
                          <TableCell>{item.productionDay ?? '—'}</TableCell>
                          <TableCell className="whitespace-nowrap">{ethioDate(item.date)}</TableCell>
                          <TableCell>{item.chicken.mortalityAgeBand ?? '—'}</TableCell>
                          <TableCell>{item.chicken.mortality}</TableCell>
                          <TableCell>{item.chicken.mortalityCause ?? '—'}</TableCell>
                          <TableCell className="font-medium">{item.chicken.closingCount}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </RecordSectionCard>

                <Card>
                  <CardContent className="space-y-3 p-4">
                    <div className="space-y-2">
                      <label
                        htmlFor={`reason-${report.id}`}
                        className="text-sm font-medium"
                      >
                        Reason for rejection (required when rejecting)
                      </label>
                      <Textarea
                        id={`reason-${report.id}`}
                        value={reasons[report.id] ?? ''}
                        onChange={(event) =>
                          setReasons((current) => ({
                            ...current,
                            [report.id]: event.target.value,
                          }))
                        }
                        placeholder="Explain what must be corrected"
                      />
                    </div>
                    <Button
                      variant="destructive"
                      onClick={() => void handleReview(report.id, 'rejected')}
                    >
                      <XCircle aria-hidden="true" />
                      Reject with reason
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )
          })}

          {pendingWeekly.map((report) => (
            <Card key={report.id}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>
                    Weekly growth check · {shedName(report.shedId, sheds)} ·{' '}
                    {batchName(report.batchId, batches)}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Week {report.weekNumber} · {ethioDate(report.date)} · submitted by{' '}
                    {report.farmerName}
                  </p>
                </div>
                <Badge variant="destructive">Approval required</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Average weight</dt>
                    <dd className="font-medium">
                      {report.averageWeight} {report.weightUnit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Chickens sampled</dt>
                    <dd className="font-medium">{report.sampleCount}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="font-medium">{report.notes || '—'}</dd>
                  </div>
                </dl>
                {report.photoDataUrl ? (
                  <img
                    src={report.photoDataUrl}
                    alt={`Week ${report.weekNumber} growth check`}
                    className="max-h-56 rounded-md border object-cover"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No photo attached.</p>
                )}
                <div className="space-y-2">
                  <label htmlFor={`reason-${report.id}`} className="text-sm font-medium">
                    Reason for rejection (required when rejecting)
                  </label>
                  <Textarea
                    id={`reason-${report.id}`}
                    value={reasons[report.id] ?? ''}
                    onChange={(event) =>
                      setReasons((current) => ({
                        ...current,
                        [report.id]: event.target.value,
                      }))
                    }
                    placeholder="Explain what must be corrected"
                  />
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button onClick={() => void handleWeeklyReview(report.id, 'approved')}>
                    <CheckCircle2 aria-hidden="true" />
                    Approve weekly check
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => void handleWeeklyReview(report.id, 'rejected')}
                  >
                    <XCircle aria-hidden="true" />
                    Reject with reason
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
