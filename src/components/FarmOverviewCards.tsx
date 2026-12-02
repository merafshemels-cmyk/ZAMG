import { useState } from 'react'
import type { ReactNode } from 'react'
import { Bird, Package } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useFarmData } from '@/context/FarmDataContext'
import { approvedReports, latestApprovedPopulation } from '@/lib/farmSelectors'

const FEED_STOCK_KEY = 'zmg-owner-feed-imported-kg'

function readImportedFeedStock() {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(FEED_STOCK_KEY)
  if (raw === null || raw.trim() === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

function OverviewCard({
  title,
  value,
  note,
  icon: Icon,
  iconClass,
  children,
  className,
}: {
  title: string
  value: string
  note: string
  icon: typeof Bird
  iconClass: string
  children?: ReactNode
  className?: string
}) {
  return (
    <Card className={`!rounded-2xl !border !border-slate-200 !bg-white !shadow-[0_3px_12px_rgba(15,35,24,0.06)] ${className ?? ''}`}>
      <CardContent className="flex items-start justify-between gap-2 p-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className={`mt-1 tracking-tight text-foreground ${title === 'Current population' ? 'text-3xl font-extrabold' : 'text-xl font-bold'}`}>
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </CardContent>
      {children ? <CardContent className="px-3 pb-3 pt-0">{children}</CardContent> : null}
    </Card>
  )
}

export function FarmOverviewCards({
  allowFeedStockEdit = false,
  farmerDetails,
}: {
  allowFeedStockEdit?: boolean
  farmerDetails?: ReactNode
}) {
  const { reports, sheds } = useFarmData()
  const [importedFeedStock, setImportedFeedStock] = useState<number | null>(readImportedFeedStock)
  const [importedInput, setImportedInput] = useState(importedFeedStock?.toString() ?? '')
  const approved = approvedReports(reports)
  const currentPopulation = latestApprovedPopulation(reports, sheds)
  const feedUsed = approved.reduce((total, report) => total + report.feed.consumedKg, 0)
  const feedRemaining = importedFeedStock === null ? null : Math.max(0, importedFeedStock - feedUsed)
  const feedUsedPercent = importedFeedStock !== null && importedFeedStock > 0
    ? Math.min(100, (feedUsed / importedFeedStock) * 100)
    : null
  const remainingPercent = importedFeedStock !== null && feedUsedPercent !== null
    ? Math.max(0, 100 - feedUsedPercent)
    : null
  const feedOverused = importedFeedStock !== null && feedUsed > importedFeedStock

  return (
    <section className={farmerDetails ? 'farmer-overview-grid' : 'grid gap-3 sm:grid-cols-2'} aria-label="Farm overview">
      <OverviewCard
        title="Current population"
        value={currentPopulation.toLocaleString()}
        note="Latest approved total across sheds"
        icon={Bird}
        iconClass="bg-emerald-100 text-emerald-700"
      >
        {farmerDetails}
      </OverviewCard>
      <OverviewCard
        title="Feed stock"
        value={feedRemaining === null ? 'Not set' : `${feedRemaining.toLocaleString()} kg`}
        note={feedRemaining === null ? 'Enter total imported feed below' : 'Available across all sheds'}
        icon={Package}
        iconClass="bg-sky-100 text-sky-700"
      >
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-md bg-muted/50 p-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Imported</p>
            <p className="text-sm font-semibold">{importedFeedStock === null ? 'Not set' : `${importedFeedStock.toLocaleString()} kg`}</p>
          </div>
          <div className="rounded-md bg-amber-50 p-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-amber-700">Used</p>
            <p className="text-sm font-semibold text-amber-900">{feedUsed.toLocaleString()} kg</p>
          </div>
          <div className={`rounded-md p-1.5 ${feedOverused ? 'bg-red-50' : 'bg-emerald-50'}`}>
            <p className={`text-[11px] font-medium uppercase tracking-wide ${feedOverused ? 'text-red-700' : 'text-emerald-700'}`}>Remaining</p>
            <p className={`text-sm font-semibold ${feedOverused ? 'text-red-900' : 'text-emerald-900'}`}>{feedRemaining === null ? 'Not set' : `${feedRemaining.toLocaleString()} kg`}</p>
          </div>
        </div>
        <div className="mt-2">
          {feedUsedPercent === null ? (
            <p className="mb-1 text-xs text-muted-foreground">Enter a valid import total to calculate stock percentages.</p>
          ) : (
            <div className="mb-1 flex justify-between text-xs text-muted-foreground">
              <span>{Math.round(remainingPercent ?? 0)}% remaining</span>
              <span>{Math.round(feedUsedPercent)}% used</span>
            </div>
          )}
          <div
            className="flex h-2.5 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={feedUsedPercent === null ? 'Feed stock percentages unavailable' : `Feed stock: ${Math.round(remainingPercent ?? 0)}% remaining, ${Math.round(feedUsedPercent)}% used`}
          >
            <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${remainingPercent ?? 0}%` }} />
            <div className="bg-amber-500 transition-all duration-500" style={{ width: `${feedUsedPercent ?? 0}%` }} />
          </div>
        </div>
        {allowFeedStockEdit ? (
          <div className="mt-2 flex items-end gap-2">
            <label className="min-w-0 flex-1 space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground">Total imported feed (kg)</span>
              <Input
                type="number"
                min={0}
                step="any"
                value={importedInput}
                onChange={(event) => setImportedInput(event.target.value)}
                className="h-9 text-sm"
                aria-label="Total imported feed stock in kilograms"
              />
            </label>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const next = Number(importedInput)
                if (!Number.isFinite(next) || next < 0) return
                window.localStorage.setItem(FEED_STOCK_KEY, String(next))
                setImportedFeedStock(next)
                setImportedInput(String(next))
              }}
            >
              Save
            </Button>
          </div>
        ) : null}
      </OverviewCard>
    </section>
  )
}
