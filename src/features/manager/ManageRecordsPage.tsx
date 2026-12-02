import { useMemo, useState } from 'react'

import { DataSourceBanner, PageHeader, StatusBadge } from '@/components/farm-ui'
import { RecordRowActions } from '@/components/record-row-actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'
import { batchName, shedName } from '@/lib/farmSelectors'
import { sectionMeta, type SectionKey } from '@/lib/recordSectionMeta'
import type { DailyReport } from '@/types/farm'

const dailySections = ['chicken', 'feed', 'mortality', 'health'] as const

function newestFirst(a: DailyReport, b: DailyReport) {
  return (
    (b.productionDay ?? 0) - (a.productionDay ?? 0) ||
    (toGregorianISO(b.date) ?? b.date.original).localeCompare(
      toGregorianISO(a.date) ?? a.date.original,
    )
  )
}

/**
 * Manager correction workspace. Imported history is editable here because both
 * farmers and managers need a way to fix a mistake on the farm.
 */
export function ManageRecordsPage() {
  const {
    reports,
    weeklyReports,
    sheds,
    batches,
    canEditRecord,
  } = useFarmData()

  const [shedFilter, setShedFilter] = useState('all')
  const [batchFilter, setBatchFilter] = useState('all')
  const [editingDaily, setEditingDaily] = useState<{
    reportId: string
    section: SectionKey
  } | null>(null)
  const [editingWeeklyId, setEditingWeeklyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const activeShed =
    shedFilter !== 'all' && sheds.some((shed) => shed.id === shedFilter)
      ? shedFilter
      : 'all'
  const shedBatches =
    activeShed === 'all'
      ? batches
      : batches.filter((batch) => batch.shedId === activeShed)
  const activeBatch =
    batchFilter !== 'all' && shedBatches.some((batch) => batch.id === batchFilter)
      ? batchFilter
      : 'all'

  const filteredReports = useMemo(
    () =>
      reports
        .filter((report) => activeShed === 'all' || report.shedId === activeShed)
        .filter((report) => activeBatch === 'all' || report.batchId === activeBatch)
        .slice()
        .sort(newestFirst),
    [reports, activeShed, activeBatch],
  )
  const filteredWeekly = useMemo(
    () =>
      weeklyReports
        .filter((report) => activeShed === 'all' || report.shedId === activeShed)
        .filter((report) => activeBatch === 'all' || report.batchId === activeBatch)
        .slice()
        .sort((a, b) => b.weekNumber - a.weekNumber),
    [weeklyReports, activeShed, activeBatch],
  )

  const editingDailyReport = editingDaily
    ? reports.find((report) => report.id === editingDaily.reportId)
    : undefined
  const editingWeeklyReport = editingWeeklyId
    ? weeklyReports.find((report) => report.id === editingWeeklyId)
    : undefined

  function handleShedChange(value: string) {
    setShedFilter(value)
    setBatchFilter('all')
    setEditingDaily(null)
    setEditingWeeklyId(null)
    setNotice(null)
  }

  function handleDailySaved() {
    setEditingDaily(null)
    setNotice('Daily correction saved and sent back for approval.')
  }

  function handleWeeklySaved() {
    setEditingWeeklyId(null)
    setNotice('Weekly correction saved and sent back for approval.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farm records"
        description="Correct daily and weekly records, including recent imported workbook history. Older imported records are locked. Saving a correction sends it back for approval."
      />
      <DataSourceBanner />

      {notice ? (
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-medium text-primary">
          {notice}
        </p>
      ) : null}

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="manager-shed">Chicken shed</Label>
            <Select
              id="manager-shed"
              value={activeShed}
              onChange={(event) => handleShedChange(event.target.value)}
            >
              <option value="all">All sheds</option>
              {sheds.map((shed) => (
                <option key={shed.id} value={shed.id}>
                  {shed.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="manager-batch">Production batch</Label>
            <Select
              id="manager-batch"
              value={activeBatch}
              onChange={(event) => {
                setBatchFilter(event.target.value)
                setEditingDaily(null)
                setEditingWeeklyId(null)
              }}
            >
              <option value="all">All batches</option>
              {shedBatches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daily records</CardTitle>
          <p className="text-sm text-muted-foreground">
            {filteredReports.length === 1
              ? '1 daily record in this view'
              : `${filteredReports.length} daily records in this view`}
            . Edit one part of a day.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {editingDailyReport && editingDaily ? (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Choose what to correct in this day"
              >
                {dailySections.map((section) => (
                  <Button
                    key={section}
                    type="button"
                    size="sm"
                    variant={
                      editingDaily.section === section ? 'default' : 'outline'
                    }
                    aria-pressed={editingDaily.section === section}
                    onClick={() =>
                      setEditingDaily({ ...editingDaily, section })
                    }
                  >
                    {sectionMeta[section].title}
                  </Button>
                ))}
              </div>
              <DailyRecordForm
                key={`${editingDailyReport.id}-${editingDaily.section}`}
                section={editingDaily.section}
                report={editingDailyReport}
                onCancel={() => setEditingDaily(null)}
                onSaved={handleDailySaved}
              />
            </div>
          ) : null}

          {filteredReports.length === 0 ? (
            <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              No daily records match this shed and batch.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Day</TableHead>
                  <TableHead>Shed / batch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Population</TableHead>
                  <TableHead>Died</TableHead>
                  <TableHead>Feed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="whitespace-nowrap">
                      {ethioDate(report.date)}
                    </TableCell>
                    <TableCell>{report.productionDay ?? '—'}</TableCell>
                    <TableCell className="min-w-44">
                      <span className="font-medium">
                        {shedName(report.shedId, sheds)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {batchName(report.batchId, batches)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={report.status} />
                    </TableCell>
                    <TableCell>{report.chicken.closingCount}</TableCell>
                    <TableCell>{report.chicken.mortality}</TableCell>
                    <TableCell>
                      {report.feed.consumedKg} kg
                      <span className="block text-xs text-muted-foreground">
                        {report.feed.feedType}
                      </span>
                    </TableCell>
                    <TableCell>
                      <RecordRowActions
                        editLabel={`Edit daily report for ${ethioDate(report.date)}`}
                        onEdit={() => {
                          setEditingDaily({
                            reportId: report.id,
                            section: 'feed',
                          })
                          setEditingWeeklyId(null)
                          setNotice(null)
                        }}
                        locked={!canEditRecord(report)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly growth checks</CardTitle>
          <p className="text-sm text-muted-foreground">
            Correct the weight check, replace the photo, or remove the photo.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {editingWeeklyReport ? (
            <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3">
              <WeeklyGrowthForm
                report={editingWeeklyReport}
                onCancel={() => setEditingWeeklyId(null)}
                onSaved={handleWeeklySaved}
              />
            </div>
          ) : null}

          {filteredWeekly.length === 0 ? (
            <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              No weekly growth checks match this shed and batch.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Week</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Shed / batch</TableHead>
                  <TableHead>Average weight</TableHead>
                  <TableHead>Sampled</TableHead>
                  <TableHead>Photo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWeekly.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium">
                      {report.weekNumber}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {ethioDate(report.date)}
                    </TableCell>
                    <TableCell className="min-w-44">
                      <span className="font-medium">
                        {shedName(report.shedId, sheds)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {batchName(report.batchId, batches)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {report.averageWeight} {report.weightUnit}
                    </TableCell>
                    <TableCell>{report.sampleCount}</TableCell>
                    <TableCell>
                      {report.photoDataUrl ? (
                        <img
                          src={report.photoDataUrl}
                          alt={`Week ${report.weekNumber}`}
                          className="size-10 rounded object-cover"
                        />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={report.status} />
                    </TableCell>
                    <TableCell>
                      <RecordRowActions
                        editLabel={`Edit weekly check for week ${report.weekNumber}`}
                        onEdit={() => {
                          setEditingWeeklyId(report.id)
                          setEditingDaily(null)
                          setNotice(null)
                        }}
                        locked={!canEditRecord(report)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
