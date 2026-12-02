import { useState } from 'react'
import { Activity, Bird, Droplets, HeartPulse, ImageOff, Package, Skull } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { DataSourceBanner } from '@/components/farm-ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'

import {
  approvedReports,
  latestApprovedPopulation,
  batchName,
  shedName,
  summarizeReports,
  weeklyReportsByStatus,
} from '@/lib/farmSelectors'

const FEED_STOCK_KEY = 'zmg-owner-feed-imported-kg'

function readImportedFeedStock() {
  if (typeof window === 'undefined') return 0
  const raw = window.localStorage.getItem(FEED_STOCK_KEY)
  if (raw === null || raw.trim() === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

type HistoryPoint = {
  date: string // Gregorian key for sorting
  displayDate: string // Ethiopian label for charts
  population: number
  feedKg: number
  mortality: number
}

function buildHistoryData(
  approved: ReturnType<typeof approvedReports>,
): HistoryPoint[] {
  const sorted = [...approved].sort((a, b) =>
    (toGregorianISO(a.date) ?? a.date.original).localeCompare(
      toGregorianISO(b.date) ?? b.date.original,
    ),
  )

  const byDate = new Map<string, HistoryPoint>()
  for (const report of sorted) {
    const date = toGregorianISO(report.date) ?? report.date.original
    const current = byDate.get(date)
    if (current) {
      current.population += report.chicken.closingCount
      current.feedKg += report.feed.consumedKg
      current.mortality += report.chicken.mortality
    } else {
      byDate.set(date, {
        date,
        displayDate: ethioDate(report.date),
        population: report.chicken.closingCount,
        feedKg: report.feed.consumedKg,
        mortality: report.chicken.mortality,
      })
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

type SummaryCardProps = {
  title: string
  value: string
  note: string
  Icon: React.ComponentType<{ className?: string; ariaHidden?: string }>
  iconClass: string
  valueClass?: string
}

function SummaryCard({
  title,
  value,
  note,
  Icon,
  iconClass,
  valueClass,
}: SummaryCardProps) {
  return (
    <Card className="owner-summary-card group !border !border-slate-200 !bg-white transition-all duration-200 hover:!border-emerald-300">
      <CardContent className="p-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-600">{title}</p>
            <p className={`mt-1 break-words tracking-tight text-slate-900 ${valueClass ?? 'text-xl font-bold'}`}>{value}</p>
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          </div>
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-black/5 transition-transform duration-200 group-hover:scale-105 ${iconClass}`}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

export function OwnerReportsPage() {
  const { reports, sheds, batches, weeklyReports } = useFarmData()
  const [importedFeedStock] = useState<number | null>(readImportedFeedStock)
  const approved = approvedReports(reports)
  const farmFeedUsedKg = approved.reduce(
    (sum, report) => sum + report.feed.consumedKg,
    0,
  )

  const totals = summarizeReports(approved)

  const currentPopulation = latestApprovedPopulation(reports, sheds)
  const feedRemainingKg = importedFeedStock === null
    ? null
    : Math.max(0, importedFeedStock - farmFeedUsedKg)
  const feedUsedPercent =
    importedFeedStock !== null && importedFeedStock > 0
      ? Math.min(100, (farmFeedUsedKg / importedFeedStock) * 100)
      : null
  const remainingPercent =
    feedUsedPercent !== null ? Math.max(0, 100 - feedUsedPercent) : null
  const feedOverused = importedFeedStock !== null && farmFeedUsedKg > importedFeedStock

  const historyData = buildHistoryData(approved)
  const approvedWeekly = weeklyReportsByStatus(weeklyReports, 'approved').sort((a, b) =>
    (toGregorianISO(b.date) ?? b.date.original).localeCompare(
      toGregorianISO(a.date) ?? a.date.original,
    ),
  )

  const latestApprovedDate = [...approved]
    .sort((a, b) =>
      (toGregorianISO(b.date) ?? b.date.original).localeCompare(
        toGregorianISO(a.date) ?? a.date.original,
      ),
    )[0]?.date
  const latestDayReports = latestApprovedDate
    ? approved.filter(
        (report) =>
          (toGregorianISO(report.date) ?? report.date.original) ===
          (toGregorianISO(latestApprovedDate) ?? latestApprovedDate.original),
      )
    : []
  const todayFeedKg = latestDayReports.reduce((sum, report) => sum + report.feed.consumedKg, 0)
  const todayMortality = latestDayReports.reduce((sum, report) => sum + report.chicken.mortality, 0)
  const todayHealthEntries = latestDayReports.filter((report) => {
    const type = report.health.consumptionType?.trim()
    const qty = report.health.quantity
    return Boolean(type) || qty > 0
  }).length
  const todayHealthSummary = todayHealthEntries > 0
    ? `${todayHealthEntries} entr${todayHealthEntries === 1 ? 'y' : 'ies'} recorded`
    : 'No entries recorded'
  const todayUpdateNote = latestApprovedDate
    ? `Latest approved day: ${ethioDate(latestApprovedDate)}`
    : 'No approved daily reports yet'

  const chartEmpty = historyData.length === 0

  return (
    <div className="space-y-5">
      <DataSourceBanner />

      <div className="owner-summary-grid">
        <SummaryCard
          title="Current Population"
          value={currentPopulation.toLocaleString()}
          note="Latest approved chicken population"
          Icon={Bird}
          iconClass="bg-emerald-100 text-emerald-700"
          valueClass="text-3xl font-extrabold"
        />
        <SummaryCard
          title="Approved Mortality"
          value={totals.mortality.toLocaleString()}
          note="Total approved mortality"
          Icon={Skull}
          iconClass="bg-red-100 text-red-700"
        />
        <Card className="owner-feed-card !border !border-slate-200 !bg-white">
          <CardContent className="p-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Feed Stock</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {feedRemainingKg === null ? 'Not set' : `${feedRemainingKg.toLocaleString()} kg`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Remaining across all sheds</p>
              </div>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                <Package className="size-5" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-md bg-muted/50 p-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Imported</p>
                <p className="text-sm font-semibold">{importedFeedStock === null ? 'Not set' : `${importedFeedStock.toLocaleString()} kg`}</p>
              </div>
              <div className="rounded-md bg-amber-50 p-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-amber-700">Used</p>
                <p className="text-sm font-semibold text-amber-900">{farmFeedUsedKg.toLocaleString()} kg</p>
              </div>
            </div>

            <div className="mt-2">
              {feedUsedPercent === null ? (
                <p className="mb-1 text-xs text-muted-foreground">Import total unavailable; set it from the Farmer workspace to calculate percentages.</p>
              ) : (
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>{Math.round(remainingPercent ?? 0)}% remaining</span>
                  <span>{Math.round(feedUsedPercent)}% used</span>
                </div>
              )}
              <div
                className="flex h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={feedUsedPercent === null ? 'Feed stock percentages unavailable' : `Feed stock: ${Math.round(remainingPercent ?? 0)}% remaining, ${Math.round(feedUsedPercent)}% used`}
              >
                <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${remainingPercent ?? 0}%` }} />
                <div className="bg-amber-500 transition-all duration-500" style={{ width: `${feedUsedPercent ?? 0}%` }} />
              </div>
            </div>

            {feedOverused ? (
              <p className="mt-2 text-[11px] text-red-600">Used feed exceeds imported stock.</p>
            ) : null}
          </CardContent>
        </Card>

      </div>

      <section className="space-y-4" aria-labelledby="today-update-title">
        <div>
          <h3 id="today-update-title" className="text-lg font-semibold tracking-tight text-foreground">Today's update</h3>
          <p className="mt-1 text-sm text-muted-foreground">{todayUpdateNote}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Feed consumption</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{todayFeedKg.toLocaleString()} kg</p>
                  <p className="mt-1 text-xs text-muted-foreground">Approved feed used on latest day</p>
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <Droplets className="size-5" aria-hidden="true" />
                </span>
              </div>
            </CardContent>
          </Card>
          <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Vitamin & medicine</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{todayHealthSummary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Approved health entries on latest day</p>
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <HeartPulse className="size-5" aria-hidden="true" />
                </span>
              </div>
            </CardContent>
          </Card>
          <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Mortality</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{todayMortality.toLocaleString()}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Approved deaths on latest day</p>
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700">
                  <Skull className="size-5" aria-hidden="true" />
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="weekly-progress-title">
        <div>
          <h3 id="weekly-progress-title" className="text-lg font-semibold tracking-tight text-foreground">Weekly progress</h3>
          <p className="mt-1 text-sm text-muted-foreground">Approved average weights and farm photos by week.</p>
        </div>
        {approvedWeekly.length === 0 ? (
          <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-none">
            <CardContent className="p-5 text-sm text-muted-foreground">
              No approved weekly growth checks yet. Approved checks will appear here with their weight and photo.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {approvedWeekly.map((record) => (
              <Card key={record.id} className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-none">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Week {record.weekNumber}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {shedName(record.shedId, sheds)} · {batchName(record.batchId, batches)} · {ethioDate(record.date)}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-bold text-emerald-800">
                      {record.averageWeight} <span className="text-sm font-semibold">{record.weightUnit}</span>
                    </p>
                  </div>
                  {record.photoDataUrl ? (
                    <img
                      src={record.photoDataUrl}
                      alt={`Week ${record.weekNumber} growth check for ${shedName(record.shedId, sheds)}`}
                      className="h-48 w-full rounded-xl border border-border object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-32 items-center justify-center gap-2 rounded-xl bg-muted/60 text-sm text-muted-foreground">
                      <ImageOff className="size-4" aria-hidden="true" />
                      No photo for this check
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">{record.sampleCount.toLocaleString()} chickens sampled</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="owner-chart-grid">
        <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="size-4 text-amber-600" aria-hidden="true" />
              Feed Consumption History
            </CardTitle>
            <p className="text-sm text-muted-foreground">Daily approved feed consumption (kg) over time.</p>
          </CardHeader>
          <CardContent className="h-80">
            {chartEmpty ? (
              <p className="text-sm text-muted-foreground">No approved historical data available for this selection.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10 }} minTickGap={28} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#dbe5de' }} />
                  <Legend />
                  <Bar dataKey="feedKg" fill="#d97706" name="Feed used (kg)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Skull className="size-4 text-red-600" aria-hidden="true" />
              Daily Mortality History
            </CardTitle>
            <p className="text-sm text-muted-foreground">Approved daily mortality records over time.</p>
          </CardHeader>
          <CardContent className="h-80">
            {chartEmpty ? (
              <p className="text-sm text-muted-foreground">No approved historical data available for this selection.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10 }} minTickGap={28} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#dbe5de' }} />
                  <Legend />
                  <Bar dataKey="mortality" fill="#dc2626" name="Mortality" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-sky-600" aria-hidden="true" />
              Feed Usage vs Population
            </CardTitle>
            <p className="text-sm text-muted-foreground">Compare approved feed consumption and chicken population over time.</p>
          </CardHeader>
          <CardContent className="h-80">
            {chartEmpty ? (
              <p className="text-sm text-muted-foreground">No approved historical data available for this selection.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10 }} minTickGap={28} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#dbe5de' }} />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="population" stroke="#059669" strokeWidth={2.5} name="Population" dot={false} activeDot={{ r: 4 }} />
                  <Line yAxisId="right" type="monotone" dataKey="feedKg" stroke="#d97706" strokeWidth={2.5} name="Feed used (kg)" dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
