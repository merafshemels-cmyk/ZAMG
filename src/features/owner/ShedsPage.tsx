import { ChevronDown } from 'lucide-react'

import { EmptyState } from '@/components/EmptyState'
import { DataSourceBanner, PageHeader, ProvenanceBadge } from '@/components/farm-ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, toGregorianISO } from '@/lib/ethiopianCalendar'
import {
  approvedReports,
  batchName,
  summarizeReports,
} from '@/lib/farmSelectors'

function quantity(value: number | null) {
  return value === null ? '—' : value.toLocaleString()
}

export function ShedsPage() {
  const { demoMode } = useAuth()
  const {
    sheds,
    batches,
    reports,
    feedInventory,
    maintenanceRecords,
    workbookSource,
  } = useFarmData()
  const approved = approvedReports(reports)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sheds"
        description={
          demoMode
            ? 'Illustrative sheds and batches with key figures for each shed. Expand workbook details only when needed.'
            : 'Key approved figures for each shed. Expand workbook details only when needed.'
        }
      />
      <DataSourceBanner />

      {sheds.length === 0 ? (
        <EmptyState
          title="No chicken houses yet"
          description="Add chicken houses and production batches before reviewing shed records."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sheds.map((shed) => {
            const shedBatches = batches.filter((batch) => batch.shedId === shed.id)
            const shedReports = approved
              .filter((report) => report.shedId === shed.id)
              .sort((a, b) =>
                (toGregorianISO(a.date) ?? a.date.original).localeCompare(
                  toGregorianISO(b.date) ?? b.date.original,
                ),
              )
            const latest = shedReports.at(-1)
            const totals = summarizeReports(shedReports)

            return (
              <Card
                key={shed.id}
                className="animate-rise transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{shed.name}</CardTitle>
                    <ProvenanceBadge provenance={shed.provenance} />
                  </div>
                  <p className="text-sm text-muted-foreground">{shed.capacityNote}</p>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <p className="font-medium">Production batches</p>
                    {shedBatches.map((batch) => (
                      <p key={batch.id} className="text-muted-foreground">
                        {batch.name} · started {ethioDate(batch.startDate)}
                      </p>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3">
                    <span className="text-muted-foreground">Latest record</span>
                    <span className="text-right font-medium">
                      {latest
                        ? `${ethioDate(latest.date)} · D${latest.productionDay ?? '?'}`
                        : '—'}
                    </span>
                    <span className="text-muted-foreground">Current population</span>
                    <span className="text-right font-medium">
                      {latest ? latest.chicken.closingCount.toLocaleString() : '—'}
                    </span>
                    <span className="text-muted-foreground">Approved records</span>
                    <span className="text-right font-medium">{shedReports.length}</span>
                    <span className="text-muted-foreground">Total mortality</span>
                    <span className="text-right font-medium">{totals.mortality}</span>
                    <span className="text-muted-foreground">Feed consumed</span>
                    <span className="text-right font-medium">{totals.feedConsumedKg} kg</span>
                    <span className="text-muted-foreground">Feed stock</span>
                    <span className="text-right font-medium">
                      {latest?.feed.remainingStockKg == null
                        ? 'Not recorded'
                        : `${latest.feed.remainingStockKg.toLocaleString()} kg`}
                    </span>
                    <span className="text-muted-foreground">Latest batch</span>
                    <span className="text-right font-medium">
                      {latest ? batchName(latest.batchId, batches) : '—'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <details className="interactive-details rounded-xl border bg-card text-card-foreground shadow-sm transition-colors hover:border-emerald-200">
        <summary className="flex cursor-pointer items-start justify-between gap-3 rounded-xl p-5 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <span>
            <span className="font-semibold">Workbook details</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              Source sheets, {feedInventory.length} ingredient receipts and{' '}
              {maintenanceRecords.length} maintenance/task rows. Click to expand.
            </span>
          </span>
          <ChevronDown className="details-chevron mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </summary>

        <div className="details-body space-y-4 border-t p-4">
          {workbookSource ? (
            <Card>
              <CardHeader>
                <CardTitle>Workbook source</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {workbookSource.fileName} · {workbookSource.note}
                </p>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="font-medium">Included sheets</p>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {workbookSource.includedSheets.map((sheet) => (
                      <li key={sheet}>{sheet}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-medium">Excluded sheets</p>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {workbookSource.excludedSheets.map((sheet) => (
                      <li key={sheet}>{sheet}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Feed ingredients — workbook receipts</CardTitle>
              <p className="text-sm text-muted-foreground">
                Quantities and units stay exactly as written. Quintals are not
                converted to kilograms.
              </p>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Ingredient</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Previous</TableHead>
                    <TableHead>New</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Source row</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feedInventory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap">
                        {ethioDate(item.receiptDate)}
                      </TableCell>
                      <TableCell className="font-medium">{item.feedType}</TableCell>
                      <TableCell>{item.unitLabel || '—'}</TableCell>
                      <TableCell>{quantity(item.previousQuantity)}</TableCell>
                      <TableCell>{quantity(item.newQuantity)}</TableCell>
                      <TableCell>{quantity(item.totalQuantity)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.sourceRow}
                      </TableCell>
                    </TableRow>
                  ))}
                  {feedInventory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No workbook ingredient receipts are loaded in this mode.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Feed machine and other tasks — workbook</CardTitle>
              <p className="text-sm text-muted-foreground">
                Service notes and tasks from the maintenance sheet.
              </p>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Source row</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {maintenanceRecords.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap">
                        {item.category === 'feed_machine' ? 'Feed machine' : 'Other task'}
                      </TableCell>
                      <TableCell>{item.itemNumber || '—'}</TableCell>
                      <TableCell>{item.description}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.sourceRow}
                      </TableCell>
                    </TableRow>
                  ))}
                  {maintenanceRecords.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No workbook maintenance records are loaded in this mode.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </details>
    </div>
  )
}
