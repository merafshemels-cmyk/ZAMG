import { useMemo, useState } from 'react'
import { Plus, Send } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  BatchCountdownCard,
  DataSourceBanner,
  PageHeader,
  StatusBadge,
  TimeLeftBadge,
} from '@/components/farm-ui'
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'
import { RecordRowActions } from '@/components/record-row-actions'
import { FarmOverviewCards } from '@/components/FarmOverviewCards'
import {
  RecordSectionCard,
  type RecordSectionCardProps,
  type SectionKey,
} from '@/components/record-section-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useFarmData } from '@/context/FarmDataContext'
import { DailyRecordForm } from '@/features/records/DailyRecordForm'
import { WeeklyGrowthForm } from '@/features/records/WeeklyGrowthForm'
import { batchName, shedName } from '@/lib/farmSelectors'
import { sectionMeta } from '@/lib/recordSectionMeta'

type Editing = { section: SectionKey; reportId: string }

type FarmerSectionCardProps = Omit<
  RecordSectionCardProps,
  'onSummaryClick' | 'summaryAriaLabel' | 'action'
> & {
  onPlus: () => void
}

function SectionCard({ onPlus, ...props }: FarmerSectionCardProps) {
  return (
    <RecordSectionCard
      {...props}
      onSummaryClick={onPlus}
      summaryAriaLabel={`Open ${props.section} entry form`}
      collapsedText="Tap the card to add an entry, or open History to view records."
      timeLeft={<TimeLeftBadge />}
      action={
        <Button
          type="button"
          size="icon"
          aria-label={`Add ${props.section} entry`}
          className={sectionMeta[props.section].plusClass}
          onClick={onPlus}
        >
          <Plus aria-hidden="true" />
        </Button>
      }
    />
  )
}

export function FarmerRecordsPage() {
  const {
    sheds,
    batches,
    reports,
    weeklyReports,
    submitReport,
    createWeeklyGrowth,
    canEditRecord,
    error: dataError,
  } = useFarmData()
  const [selectedShedId, setShedId] = useState(sheds[0]?.id ?? '')
  // Production data arrives asynchronously, so keep the visible selection derived.
  const shedId = sheds.find((shed) => shed.id === selectedShedId)?.id ?? sheds[0]?.id ?? ''
  const availableBatches = useMemo(
    () => batches.filter((batch) => batch.shedId === shedId),
    [batches, shedId],
  )
  const [selectedBatchId, setBatchId] = useState(batches[0]?.id ?? '')
  const activeBatch =
    availableBatches.find((batch) => batch.id === selectedBatchId) ?? availableBatches[0]
  const [openSection, setOpenSection] = useState<SectionKey | null>('health')
  const [editing, setEditing] = useState<Editing | null>(null)
  const [editingWeeklyId, setEditingWeeklyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const batchReports = useMemo(
    () =>
      reports
        .filter((report) => report.shedId === shedId && report.batchId === activeBatch?.id)
        .sort((a, b) =>
          (a.productionDay ?? 0) !== (b.productionDay ?? 0)
            ? (a.productionDay ?? 0) - (b.productionDay ?? 0)
            : (toGregorianISO(a.date) ?? a.date.original).localeCompare(
                toGregorianISO(b.date) ?? b.date.original,
              ),
        ),
    [reports, shedId, activeBatch],
  )
  const batchWeekly = useMemo(
    () =>
      weeklyReports
        .filter((report) => report.shedId === shedId && report.batchId === activeBatch?.id)
        .sort((a, b) => a.weekNumber - b.weekNumber),
    [weeklyReports, shedId, activeBatch],
  )

  if (sheds.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="font-medium text-[#16231b]">No chicken houses available yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add chicken houses and batches before recording daily farm data.
          </p>
        </CardContent>
      </Card>
    )
  }

  const currentReport = batchReports.at(-1)



  const healthHistory = batchReports.slice(-18)
  const currentWeekly = batchWeekly.at(-1)
  const editingReport = editing
    ? reports.find((report) => report.id === editing.reportId)
    : undefined
  const editingWeeklyReport = editingWeeklyId
    ? weeklyReports.find((report) => report.id === editingWeeklyId)
    : undefined

  function handleShedChange(value: string) {
    setShedId(value)
    const firstBatch = batches.find((batch) => batch.shedId === value)
    if (firstBatch) setBatchId(firstBatch.id)
    setEditing(null)
    setEditingWeeklyId(null)
    setNotice(null)
  }

  async function handlePlus(section: SectionKey, reportId?: string) {
    if (section === 'growth') {
      if (!currentWeekly && activeBatch) {
        const id = await createWeeklyGrowth(shedId, activeBatch.id)
        if (!id) {
          setNotice(dataError ?? 'The weekly check could not be created.')
          return
        }
        setEditingWeeklyId(id)
      } else {
        setEditingWeeklyId(currentWeekly?.id ?? null)
      }
      setOpenSection('growth')
      setNotice(null)
      return
    }
    if (!currentReport) return
    setOpenSection(section)
    setEditing({ section, reportId: reportId ?? currentReport.id })
    setNotice(null)
  }

  function handleSaved() {
    setEditing(null)
    setEditingWeeklyId(null)
    setNotice('Correction saved and sent to the manager for review.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farm records"
        description="Track daily feed, health, mortality, and weekly growth for your shed."
        action={
          <Button asChild size="sm">
            <Link to={`/app/farmer/daily-entry?shed=${shedId}&batch=${activeBatch?.id ?? ''}`}>
              <Plus aria-hidden="true" />
              New daily entry
            </Link>
          </Button>
        }
      />
      <DataSourceBanner />
      <FarmOverviewCards allowFeedStockEdit farmerDetails={
        <div className="space-y-3 border-t border-border pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-white px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Selected batch population</p>
              <p className="mt-1 text-xl font-bold text-emerald-950">
                {currentReport?.chicken.closingCount ?? '—'}{' '}
                <span className="text-sm font-semibold text-emerald-700">chickens</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'growth' ? null : 'growth')}
              className="rounded-lg border border-teal-200 bg-teal-50/80 px-3 py-2 text-left transition hover:border-teal-300 hover:bg-teal-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Average weight</p>
              <p className="mt-1 text-xl font-bold text-teal-950">
                {currentWeekly
                  ? `${currentWeekly.averageWeight} ${currentWeekly.weightUnit}`
                  : '—'}{' '}
                {currentWeekly ? (
                  <span className="text-sm font-semibold text-teal-700">Week {currentWeekly.weekNumber}</span>
                ) : null}
              </p>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="farmer-shed" className="text-sm font-medium">Chicken shed</Label>
              <Select
                id="farmer-shed"
                className="h-10"
                value={shedId}
                onChange={(event) => handleShedChange(event.target.value)}
              >
                {sheds.map((shed) => (
                  <option key={shed.id} value={shed.id}>{shed.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="farmer-batch" className="text-sm font-medium">Production batch</Label>
              <Select
                id="farmer-batch"
                className="h-10"
                value={activeBatch?.id ?? ''}
                onChange={(event) => {
                  setBatchId(event.target.value)
                  setEditing(null)
                  setEditingWeeklyId(null)
                }}
              >
                {availableBatches.map((batch) => (
                  <option key={batch.id} value={batch.id}>{batch.name}</option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      } />
      <BatchCountdownCard />

      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-medium text-primary">
          {notice}
        </p>
      ) : null}



      {!currentReport ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No daily record exists for this shed and batch yet.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Current record</p>
              <p className="mt-1 text-base font-semibold text-foreground">
                Day {currentReport.productionDay ?? activeBatch?.currentDay ?? '—'} · {ethioDate(currentReport.date)}
              </p>
              <p className="text-sm text-muted-foreground">
                {shedName(currentReport.shedId, sheds)} · {batchName(currentReport.batchId, batches)}
              </p>
            </div>
            <StatusBadge status={currentReport.status} />
          </div>

          {currentReport.status === 'rejected' && currentReport.rejectionReason ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p className="font-medium text-destructive">Manager rejected this report</p>
              <p className="mt-1 text-muted-foreground">
                Reason: {currentReport.rejectionReason}
              </p>
            </div>
          ) : null}

          {currentReport.isHistorical ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              This is imported workbook history. Recent days can be corrected;
              older imported records are locked. A correction goes back to the
              manager for approval before it returns to the owner report.
            </p>
          ) : null}

          <SectionCard
            section="feed"
            summaryValue={`${currentReport.feed.consumedKg} kg used today`}
            summaryNote={`${currentReport.feed.feedType} · ${
              currentReport.feed.remainingStockKg === null
                ? 'stock not recorded'
                : `${currentReport.feed.remainingStockKg} kg left`
            }`}
            open={openSection === 'feed'}
            onToggle={() => setOpenSection(openSection === 'feed' ? null : 'feed')}
            onPlus={() => void handlePlus('feed')}
            form={editing?.section === 'feed' && editingReport ? (
              <DailyRecordForm
                key={`${editingReport.id}-feed`}
                section="feed"
                report={editingReport}
                onCancel={() => setEditing(null)}
                onSaved={handleSaved}
              />
            ) : undefined}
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batchReports.slice(-8).map((report) => (
                  <TableRow key={report.feed.id}>
                    <TableCell>{report.productionDay ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">{ethioDate(report.date)}</TableCell>
                    <TableCell>{report.feed.feedType}</TableCell>
                    <TableCell>{report.feed.receivedKg} kg</TableCell>
                    <TableCell>{report.feed.consumedKg} kg</TableCell>
                    <TableCell>
                      {report.feed.remainingStockKg === null
                        ? '—'
                        : `${report.feed.remainingStockKg} kg`}
                    </TableCell>
                    <TableCell>
                      <RecordRowActions
                        editLabel={`Edit feed for ${ethioDate(report.date)}`}
                        onEdit={() => void handlePlus('feed', report.id)}
                        locked={!canEditRecord(report)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          <SectionCard
            section="health"
            summaryValue="Vitamin or medicine given today"
            summaryNote="Tap + to add an entry · use the pencil to correct a day"
            open={openSection === 'health'}
            onToggle={() => setOpenSection(openSection === 'health' ? null : 'health')}
            onPlus={() => void handlePlus('health')}
            form={editing?.section === 'health' && editingReport ? (
              <DailyRecordForm
                key={`${editingReport.id}-health`}
                section="health"
                report={editingReport}
                onCancel={() => setEditing(null)}
                onSaved={handleSaved}
              />
            ) : undefined}
          >
            <div className="space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <p className="text-sm font-medium">
                  Vitamin and medicine history — last {healthHistory.length} days
                </p>
                <span className="text-xs text-muted-foreground">
                  Use the pencil to correct any day. Corrections return for manager approval.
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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {healthHistory.map((report) => {
                    const day = report.productionDay ?? ethioDate(report.date)
                    return (
                      <TableRow key={report.health.id}>
                        <TableCell className="font-medium">{day}</TableCell>
                        <TableCell className="whitespace-nowrap">{ethioDate(report.date)}</TableCell>
                        <TableCell>{report.health.consumptionType}</TableCell>
                        <TableCell>
                          {report.health.sourceMeasurementText ?? report.health.measurement}
                        </TableCell>
                        <TableCell>{report.health.sourceDosageText ?? '—'}</TableCell>
                        <TableCell>{report.health.quantity || '—'}</TableCell>
                        <TableCell><StatusBadge status={report.status} /></TableCell>
                        <TableCell>
                          <RecordRowActions
                            editLabel={`Edit medicine for ${ethioDate(report.date)}`}
                            onEdit={() => void handlePlus('health', report.id)}
                            locked={!canEditRecord(report)}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </SectionCard>

          <SectionCard
            section="mortality"
            summaryValue={`${currentReport.chicken.mortality} chickens died`}
            summaryNote={`${currentReport.chicken.mortalityCause ?? 'Cause not set'}`}
            open={openSection === 'mortality'}
            onToggle={() => setOpenSection(openSection === 'mortality' ? null : 'mortality')}
            onPlus={() => void handlePlus('mortality')}
            form={editing?.section === 'mortality' && editingReport ? (
              <DailyRecordForm
                key={`${editingReport.id}-mortality`}
                section="mortality"
                report={editingReport}
                onCancel={() => setEditing(null)}
                onSaved={handleSaved}
              />
            ) : undefined}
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batchReports.slice(-8).map((report) => (
                  <TableRow key={`${report.id}-mortality`}>
                    <TableCell>{report.productionDay ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">{ethioDate(report.date)}</TableCell>
                    <TableCell>—</TableCell>
                    <TableCell>{report.chicken.mortality}</TableCell>
                    <TableCell>{report.chicken.mortalityCause ?? '—'}</TableCell>
                    <TableCell className="font-medium">{report.chicken.closingCount}</TableCell>
                    <TableCell>
                      <RecordRowActions
                        editLabel={`Edit mortality for ${ethioDate(report.date)}`}
                        onEdit={() => void handlePlus('mortality', report.id)}
                        locked={!canEditRecord(report)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          <SectionCard
            section="growth"
            summaryValue={
              currentWeekly
                ? `Week ${currentWeekly.weekNumber} · ${currentWeekly.averageWeight} ${currentWeekly.weightUnit} avg`
                : 'No weekly check yet'
            }
            summaryNote={
              currentWeekly
                ? `${currentWeekly.sampleCount} chickens sampled · ${ethioDate(currentWeekly.date)}`
                : 'Add a weekly weight check and photo'
            }
            open={openSection === 'growth'}
            onToggle={() => setOpenSection(openSection === 'growth' ? null : 'growth')}
            onPlus={() => void handlePlus('growth')}
            form={editingWeeklyReport ? (
              <WeeklyGrowthForm
                report={editingWeeklyReport}
                onCancel={() => setEditingWeeklyId(null)}
                onSaved={handleSaved}
              />
            ) : undefined}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Week</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Avg weight</TableHead>
                  <TableHead>Sampled</TableHead>
                  <TableHead>Photo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batchWeekly.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium">{report.weekNumber}</TableCell>
                    <TableCell className="whitespace-nowrap">{ethioDate(report.date)}</TableCell>
                    <TableCell>{report.averageWeight} {report.weightUnit}</TableCell>
                    <TableCell>{report.sampleCount}</TableCell>
                    <TableCell>
                      {report.photoDataUrl ? (
                        <img src={report.photoDataUrl} alt={`Week ${report.weekNumber}`} className="size-10 rounded object-cover" />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell><StatusBadge status={report.status} /></TableCell>
                    <TableCell>
                      <RecordRowActions
                        editLabel={`Edit weekly check for week ${report.weekNumber}`}
                        onEdit={() => {
                          setOpenSection('growth')
                          setEditingWeeklyId(report.id)
                          setNotice(null)
                        }}
                        locked={!canEditRecord(report)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          {currentReport.status === 'draft' ? (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    Ready to send day {currentReport.productionDay ?? ethioDate(currentReport.date)} for review
                  </p>
                  <p className="text-xs text-muted-foreground">
                    The manager will approve or reject this report.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    void submitReport(currentReport.id).then((result) => {
                      setNotice(
                        result ?? 'Day report submitted for manager review.',
                      )
                    })
                  }}
                >
                  <Send aria-hidden="true" />
                  Submit day report
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  )
}



