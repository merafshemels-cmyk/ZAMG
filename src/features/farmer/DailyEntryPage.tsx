import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, ClipboardList } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { DataSourceBanner, PageHeader } from '@/components/farm-ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, todayISO, toGregorianISO } from '@/lib/ethiopianCalendar'
import {
  feedTypes,
  healthMeasurements,
  healthTypes,
} from '@/lib/farmerOptions'

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        required
      />
    </div>
  )
}

export function DailyEntryPage() {
  const [searchParams] = useSearchParams()
  const { sheds, batches, reports, saveDraft, submitReport, error: dataError } = useFarmData()
  const [shedId] = useState(() => {
    const requested = searchParams.get('shed')
    return sheds.find((shed) => shed.id === requested)?.id ?? sheds[0]?.id ?? ''
  })
  const availableBatches = useMemo(
    () => batches.filter((batch) => batch.shedId === shedId),
    [batches, shedId],
  )
  const [batchId] = useState(() => {
    const requested = searchParams.get('batch')
    return availableBatches.find((batch) => batch.id === requested)?.id ?? availableBatches[0]?.id ?? ''
  })
  const date = todayISO()
  const [submittedBy, setSubmittedBy] = useState('')
  const [mortality, setMortality] = useState(0)
  const [feedType, setFeedType] = useState<string>(feedTypes[1])
  const [feedConsumedKg, setFeedConsumedKg] = useState(0)
  const [consumptionType, setConsumptionType] = useState<string>(healthTypes[0])
  const [measurement, setMeasurement] = useState<string>(healthMeasurements[0])
  const [quantity, setQuantity] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const previousReport = useMemo(
    () => reports
      .filter((report) => report.shedId === shedId && report.batchId === batchId)
      .sort((a, b) =>
        (toGregorianISO(a.date) ?? a.date.original).localeCompare(
          toGregorianISO(b.date) ?? b.date.original,
        ),
      )
      .at(-1),
    [reports, shedId, batchId],
  )
  const openingCount = previousReport?.chicken.closingCount ?? 0

  async function handleSave(shouldSubmit: boolean) {
    setMessage(null)
    setError(null)
    setSaving(true)

    try {
      if (!shedId || !batchId) {
        setError('Add a chicken shed and production batch before saving entries.')
        return
      }
      if (mortality > openingCount) {
        setError('Mortality cannot exceed the latest recorded batch population.')
        return
      }

      const id = await saveDraft({
        shedId,
        batchId,
        date,
        submittedBy: submittedBy.trim(),
        openingCount,
        received: 0,
        mortality,
        soldOrTransferred: 0,
        feedType,
        feedReceivedKg: 0,
        feedConsumedKg,
        remainingStockKg: null,
        observation: 'No health observation recorded',
        actionTaken: 'No action recorded',
        consumptionType,
        measurement,
        quantity,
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
        setMessage('Daily mortality, feed, and vitamin/medicine report submitted for manager review.')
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

  const selectedShed = sheds.find((shed) => shed.id === shedId)
  const selectedBatch = batches.find((batch) => batch.id === batchId)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily entry"
        description={`${selectedShed?.name ?? 'Chicken shed'} · ${selectedBatch?.name ?? 'Production batch'} · ${ethioDate(date)}`}
      />
      <DataSourceBanner />

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div className="max-w-sm space-y-2">
          <Label htmlFor="submitted-by">Submitted by</Label>
          <Input
            id="submitted-by"
            placeholder="Enter your name"
            value={submittedBy}
            onChange={(event) => setSubmittedBy(event.target.value)}
            autoComplete="name"
            required
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Mortality</CardTitle>
          </CardHeader>
          <CardContent className="max-w-sm">
            <NumberField
              id="mortality"
              label="Chickens died today"
              value={mortality}
              onChange={setMortality}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily feed consumption</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="feedType">Feed type</Label>
              <Select id="feedType" value={feedType} onChange={(event) => setFeedType(event.target.value)} required>
                {feedTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </Select>
            </div>
            <NumberField
              id="feedConsumed"
              label="Feed consumed today (kg)"
              value={feedConsumedKg}
              onChange={setFeedConsumedKg}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vitamin and medicine</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="consumptionType">Type</Label>
              <Select id="consumptionType" value={consumptionType} onChange={(event) => setConsumptionType(event.target.value)} required>
                {healthTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="measurement">Measurement</Label>
              <Select id="measurement" value={measurement} onChange={(event) => setMeasurement(event.target.value)} required>
                {healthMeasurements.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
              </Select>
            </div>
            <NumberField id="quantity" label="How many" value={quantity} onChange={setQuantity} />
          </CardContent>
        </Card>

        {sheds.length === 0 || availableBatches.length === 0 ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            No chicken shed or production batch is available yet. Import the farm structure before recording entries.
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {message ? (
          <p className="flex items-center gap-2 text-sm font-medium text-primary" role="status">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {message}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" disabled={saving || sheds.length === 0 || availableBatches.length === 0}>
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
    </div>
  )
}
