import { useEffect, useState } from 'react'
import { Activity, Bird, Package, Skull, Wheat } from 'lucide-react'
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

import { BatchCountdownCard, DataSourceBanner } from '@/components/farm-ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'

import {
  approvedReports,
  summarizeReports,
} from '@/lib/farmSelectors'

const FEED_STOCK_KEY = 'zmg-owner-feed-imported-kg'

function readImportedFeedStock() {
  if (typeof window === 'undefined') return 0
  const raw = window.localStorage.getItem(FEED_STOCK_KEY)
  const value = raw === null ? 0 : Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : 0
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
}

function SummaryCard({
  title,
  value,
  note,
  Icon,
  iconClass,
}: SummaryCardProps) {
  return (
    <Card className="relative overflow-hidden rounded-md border border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-white shadow-sm transition-shadow hover:shadow-md flex flex-col min-h-[280px]">
      <CardContent className="p-5 flex-1">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  )
}

export function OwnerReportsPage() {
  const { reports, sheds } = useFarmData()
  const [importedFeedStock, setImportedFeedStock] = useState<number>(readImportedFeedStock)
  const [importedInput, setImportedInput] = useState<string>(() =>
    String(readImportedFeedStock()),
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(FEED_STOCK_KEY, String(importedFeedStock))
  }, [importedFeedStock])

  const approved = approvedReports(reports)
  const farmFeedUsedKg = approved.reduce(
    (sum, report) => sum + report.feed.consumedKg,
    0,
  )

  const shedSummaries = sheds.map((shed) => {
    const shedReports = approved
      .filter((report) => report.shedId === shed.id)
      .sort((a, b) =>
        (toGregorianISO(a.date) ?? a.date.original).localeCompare(
          toGregorianISO(b.date) ?? b.date.original,
        ),
      )

    return {
      shed,
      latest: shedReports.at(-1),
      totals: summarizeReports(shedReports),
      approvedCount: shedReports.length,
    }
  })

  const totals = summarizeReports(approved)

  const currentPopulation = shedSummaries.reduce(
    (sum, summary) => sum + (summary.latest?.chicken.closingCount ?? 0),
    0,
  )
  const feedUsedKg = totals.feedConsumedKg
  const feedRemainingKg = Math.max(0, importedFeedStock - farmFeedUsedKg)
  const feedUsedPercent =
    importedFeedStock > 0
      ? Math.min(100, (farmFeedUsedKg / importedFeedStock) * 100)
      : 0
  const remainingPercent =
    importedFeedStock > 0 ? Math.max(0, 100 - feedUsedPercent) : 0
  const feedOverused = farmFeedUsedKg > importedFeedStock && importedFeedStock > 0

  const historyData = buildHistoryData(approved)

  const chartEmpty = historyData.length === 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Today's Report</h2>
        <div className="mt-3">
          <BatchCountdownCard />
        </div>
      </div>
      <DataSourceBanner />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Current Population"
          value={currentPopulation.toLocaleString()}
          note="Latest approved chicken population"
          Icon={Bird}
          iconClass="bg-emerald-100 text-emerald-700"
        />
        <SummaryCard
          title="Approved Mortality"
          value={totals.mortality.toLocaleString()}
          note="Total approved mortality"
          Icon={Skull}
          iconClass="bg-red-100 text-red-700"
        />
        <SummaryCard
          title="Feed Usage"
          value={`${feedUsedKg.toLocaleString()} kg`}
          note="Total approved feed consumed"
          Icon={Wheat}
          iconClass="bg-amber-100 text-amber-700"
        />

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Feed Stock</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                  {feedRemainingKg.toLocaleString()} <span className="text-base font-medium text-muted-foreground">kg left</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Shared by all sheds</p>
              </div>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                <Package className="size-5" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md bg-muted/50 p-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Imported</p>
                <p className="text-sm font-semibold">{importedFeedStock.toLocaleString()} kg</p>
              </div>
              <div className="rounded-md bg-amber-50 p-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-amber-700">Used</p>
                <p className="text-sm font-semibold text-amber-900">{farmFeedUsedKg.toLocaleString()} kg</p>
              </div>
              <div className={`rounded-md p-2 ${feedOverused ? 'bg-red-50' : 'bg-emerald-50'}`}>
                <p className={`text-[11px] font-medium uppercase tracking-wide ${feedOverused ? 'text-red-700' : 'text-emerald-700'}`}>Remaining</p>
                <p className={`text-sm font-semibold ${feedOverused ? 'text-red-900' : 'text-emerald-900'}`}>{feedRemainingKg.toLocaleString()} kg</p>
              </div>
            </div>

            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-emerald-500" />
                  Remaining
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-amber-500" />
                  Used
                </span>
              </div>
              <div
                className="flex h-2.5 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`Feed stock: ${Math.round(remainingPercent)}% remaining, ${Math.round(feedUsedPercent)}% used`}
              >
                <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${importedFeedStock > 0 ? remainingPercent : 0}%` }} />
                <div className="bg-amber-500 transition-all duration-500" style={{ width: `${importedFeedStock > 0 ? Math.min(feedUsedPercent, 100) : 0}%` }} />
              </div>
            </div>

            <div className="mt-3 flex items-end gap-2">
              <label className="flex-1 space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">Total imported feed (kg)</span>
                <Input
                  type="number"
                  min={0}
                  value={importedInput}
                  onChange={(e) => setImportedInput(e.target.value)}
                  className="h-8 text-sm"
                  aria-label="Total imported feed stock in kilograms"
                />
              </label>
              <Button
                type="button"
                size="sm"
                className="h-8"
                onClick={() => {
                  const next = Math.max(0, Number(importedInput) || 0)
                  setImportedFeedStock(next)
                  setImportedInput(String(next))
                }}
              >
                Save
              </Button>
            </div>
            {feedOverused ? (
              <p className="mt-2 text-[11px] text-red-600">Used feed exceeds imported stock.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-xl shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-emerald-600" aria-hidden="true" />
              Population History
            </CardTitle>
            <p className="text-sm text-muted-foreground">Approved chicken population from earliest records to today.</p>
          </CardHeader>
          <CardContent className="h-80">
            {chartEmpty ? (
              <p className="text-sm text-muted-foreground">No approved historical data available for this selection.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10 }} minTickGap={28} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#dbe5de' }} />
                  <Legend />
                  <Line type="monotone" dataKey="population" stroke="#059669" strokeWidth={2.5} name="Population" dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm">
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
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-xl shadow-sm">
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

        <Card className="rounded-xl shadow-sm">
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