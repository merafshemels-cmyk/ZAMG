import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, ClipboardList } from 'lucide-react'

import {
  BatchCountdownCard,
  DataSourceBanner,
  PageHeader,
  StatusBadge,
} from '@/components/farm-ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, todayISO } from '@/lib/ethiopianCalendar'
import {
  batchName,
  shedName,
  reportsByStatus,
  statusLabels,
} from '@/lib/farmSelectors'

function NumberField({
  id,
  label,
  value,
  onChange,
  min = 0,
}: {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={min}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        required
      />
    </div>
  )
}

export function DailyEntryPage() {
  const { user, demoMode } = useAuth()
  const {
    sheds,
    batches,
    reports,
    saveDraft,
    submitReport,
    error: dataError,
  } = useFarmData()

  const [shedId, setShedId] = useState(sheds[0]?.id ?? '')
  const availableBatches = useMemo(
    () => batches.filter((batch) => batch.shedId === shedId),
    [batches, shedId],
  )
  const [batchId, setBatchId] = useState(availableBatches[0]?.id ?? '')
  const [date, setDate] = useState(todayISO())
  const [openingCount, setOpeningCount] = useState(1200)
  const [received, setReceived] = useState(0)
  const [mortality, setMortality] = useState(0)
  const [soldOrTransferred, setSoldOrTransferred] = useState(0)
  const [feedType, setFeedType] = useState('Broiler grower')
  const [feedReceivedKg, setFeedReceivedKg] = useState(0)
  const [feedConsumedKg, setFeedConsumedKg] = useState(0)
  const [remainingStockKg, setRemainingStockKg] = useState(0)
  const [observation, setObservation] = useState('')
  const [actionTaken, setActionTaken] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const closingCount = openingCount + received - mortality - soldOrTransferred
  const myReports = reports.filter(
    (report) => report.farmerName === user?.name,
  )

  function handleShedChange(value: string) {
    setShedId(value)
    const first = batches.find((batch) => batch.shedId === value)
    if (first) setBatchId(first.id)
  }

  async function handleSave(shouldSubmit: boolean) {
    setMessage(null)
    setError(null)
    setSaving(true)

    try {
      if (!shedId || !batchId) {
        setError('Add a chicken shed and production batch before saving entries.')
        return
      }
      if (closingCount < 0) {
        setError('Closing population cannot be negative.')
        return
      }

      const id = await saveDraft({
        shedId,
        batchId,
        date,
        openingCount,
        received,
        mortality,
        soldOrTransferred,
        feedType,
        feedReceivedKg,
        feedConsumedKg,
        remainingStockKg,
        observation: observation.trim() || 'No health observation recorded',
        actionTaken: actionTaken.trim() || 'No action recorded',
        consumptionType: 'Vitamin',
        measurement: 'ml',
        quantity: 0,
      })

      if (!id) {
        setError(dataError ?? 'The entry could not be saved.')
        return
      }

      if (shouldSubmit) {
        const submitError = await submitReport(id)
        if (submitError) {
          setError(submitError)
          return
        }
        setMessage('Report saved and submitted for manager review.')
      } else {
        setMessage('Draft saved. You can submit it from My Reports.')
      }
    } finally {
      setSaving(false)
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSave(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily entry"
        description="Record one day of activity for a specific Chicken shed and production batch."
      />
      <DataSourceBanner />

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <BatchCountdownCard />
      </div>



      <form onSubmit={handleFormSubmit} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Record details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="shed">Chicken shed</Label>
              <Select
                id="shed"
                value={shedId}
                onChange={(event) => handleShedChange(event.target.value)}
                required
              >
                {sheds.map((shed) => (
                  <option key={shed.id} value={shed.id}>
                    {shed.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="batch">Production batch</Label>
              <Select
                id="batch"
                value={batchId}
                onChange={(event) => setBatchId(event.target.value)}
                required
              >
                {availableBatches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Recording date</Label>
              <Input
                id="date"
                type="date"
                value={date}
                max={todayISO()}
                onChange={(event) => setDate(event.target.value)}
                required
              />
              <p className="text-xs font-medium text-emerald-700">
                Ethiopian: {ethioDate(date)}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="farmer">Responsible farmer</Label>
              <Input id="farmer" value={user?.name ?? 'Farmer'} readOnly />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Chicken population</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberField id="opening" label="Opening population" value={openingCount} onChange={setOpeningCount} />
            <NumberField id="received" label="Chickens received" value={received} onChange={setReceived} />
            <NumberField id="mortality" label="Daily mortality" value={mortality} onChange={setMortality} />
            <NumberField id="sold" label="Sold or transferred" value={soldOrTransferred} onChange={setSoldOrTransferred} />
            <div className="space-y-2">
              <Label htmlFor="closing">Closing population</Label>
              <Input id="closing" value={closingCount} readOnly className="font-medium" />
              <p className="text-xs text-muted-foreground">
                Calculated from opening + received − mortality − sold/transferred.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Feed and health</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="feedType">Feed type</Label>
              <Input id="feedType" value={feedType} onChange={(event) => setFeedType(event.target.value)} required />
            </div>
            <NumberField id="feedReceived" label="Feed received (kg)" value={feedReceivedKg} onChange={setFeedReceivedKg} />
            <NumberField id="feedConsumed" label="Feed consumed (kg)" value={feedConsumedKg} onChange={setFeedConsumedKg} />
            <NumberField id="feedRemaining" label="Remaining feed stock (kg)" value={remainingStockKg} onChange={setRemainingStockKg} />
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="observation">Health observations</Label>
              <Textarea id="observation" value={observation} onChange={(event) => setObservation(event.target.value)} placeholder="Observed health signs" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="action">Action taken</Label>
              <Textarea id="action" value={actionTaken} onChange={(event) => setActionTaken(event.target.value)} placeholder="Any action taken" />
            </div>
          </CardContent>
        </Card>

        {sheds.length === 0 || availableBatches.length === 0 ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            No chicken shed or production batch is available yet. Import the farm
            structure or add houses and batches before recording daily entries.
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {message ? (
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {message}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            disabled={saving || sheds.length === 0 || availableBatches.length === 0}
          >
            <ClipboardList aria-hidden="true" />
            {saving ? 'Saving…' : 'Submit for review'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={saving || sheds.length === 0 || availableBatches.length === 0}
            onClick={() => void handleSave(false)}
          >
            Save draft
          </Button>
        </div>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Recent entries</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Shed</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Closing</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {myReports.slice(0, 8).map((report) => (
                <TableRow key={report.id}>
                  <TableCell>{ethioDate(report.date)}</TableCell>
                  <TableCell>{shedName(report.shedId, sheds)}</TableCell>
                  <TableCell>{batchName(report.batchId, batches)}</TableCell>
                  <TableCell>{report.chicken.closingCount}</TableCell>
                  <TableCell><StatusBadge status={report.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        {demoMode ? 'Status values in this demo: ' : 'Status values: '}
        {Object.values(statusLabels).join(' · ')}
      </p>
      <p className="text-xs text-muted-foreground">
        Pending reports: {reportsByStatus(reports, 'pending').length}
      </p>
    </div>
  )
}
