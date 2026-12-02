import { useMemo, useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'

import { StatusBadge } from '@/components/farm-ui'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useFarmData } from '@/context/FarmDataContext'
import {
  ageBandForDays,
  feedKgOptions,
  feedTypes,
  healthMeasurements,
  healthTypes,
  mortalityCauses,
} from '@/lib/farmerOptions'
import { ethioDate, todayISO, toGregorianISO } from '@/lib/ethiopianCalendar'
import { batchName, shedName } from '@/lib/farmSelectors'
import { sectionMeta } from '@/lib/recordSectionMeta'
import type { SectionKey } from '@/lib/recordSectionMeta'
import type { DailyReport } from '@/types/farm'

function NumberInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: number | string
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

function Dropdown({
  id,
  label,
  value,
  onChange,
  options,
  formatOption = (option) => String(option),
}: {
  id: string
  label: string
  value: string | number
  onChange: (value: string) => void
  options: readonly (string | number)[]
  formatOption?: (option: string | number) => string
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        {options.map((option) => (
          <option key={String(option)} value={String(option)}>
            {formatOption(option)}
          </option>
        ))}
      </Select>
    </div>
  )
}

/** Correct one part of an existing daily report. */
export function DailyRecordForm({
  section,
  report,
  onCancel,
  onSaved,
}: {
  section: SectionKey
  report: DailyReport
  onCancel: () => void
  onSaved: () => void
}) {
  const {
    sheds,
    batches,
    updateChickenRecord,
    updateFeedConsumption,
    updateMortality,
    updateHealthObservation,
  } = useFarmData()

  const [openingCount, setOpeningCount] = useState(report.chicken.openingCount)
  const [received, setReceived] = useState(report.chicken.received)
  const [soldOrTransferred, setSoldOrTransferred] = useState(
    report.chicken.soldOrTransferred,
  )
  const ageBand =
    report.chicken.mortalityAgeBand ?? ageBandForDays(report.birdAgeDays)
  const [died, setDied] = useState(report.chicken.mortality)
  const [cause, setCause] = useState(
    report.chicken.mortalityCause ?? mortalityCauses[0],
  )
  const [feedType, setFeedType] = useState(report.feed.feedType)
  const [consumedKg, setConsumedKg] = useState(report.feed.consumedKg)
  const observation = report.health.observation
  const actionTaken = report.health.actionTaken
  const [consumptionType, setConsumptionType] = useState(
    report.health.consumptionType ?? healthTypes[0],
  )
  const [measurement, setMeasurement] = useState(
    report.health.measurement ?? healthMeasurements[0],
  )
  const [quantity, setQuantity] = useState(report.health.quantity ?? 0)
  const originalGregorianDate = toGregorianISO(report.date) ?? ''
  const [date, setDate] = useState(originalGregorianDate || todayISO())
  const [error, setError] = useState<string | null>(null)
  const dateChanged = date !== originalGregorianDate
  const dateOverride = dateChanged ? date : undefined

  const diedOptions = useMemo(() => {
    const values = Array.from({ length: 11 }, (_, index) => index)
    return [...new Set([...values, report.chicken.mortality])].sort((a, b) => a - b)
  }, [report.chicken.mortality])
  const feedOptions = useMemo(
    () =>
      [...new Set([...feedKgOptions, report.feed.consumedKg])].sort(
        (a, b) => a - b,
      ),
    [report.feed.consumedKg],
  )

  const closingCount = openingCount + received - died - soldOrTransferred
  const nextFeedStock =
    report.feed.remainingStockKg === null
      ? null
      : Math.max(
          0,
          report.feed.remainingStockKg + report.feed.consumedKg - consumedKg,
        )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    let result: string | null
    if (section === 'chicken') {
      if (closingCount < 0) {
        setError('Closing population cannot be negative.')
        return
      }
      result = await updateChickenRecord(report.id, {
        openingCount,
        received,
        soldOrTransferred,
      })
    } else if (section === 'feed') {
      result = await updateFeedConsumption(report.id, {
        feedType,
        consumedKg,
        date: dateOverride,
      })
    } else if (section === 'mortality') {
      result = await updateMortality(report.id, {
        count: died,
        ageBand,
        cause,
        date: dateOverride,
      })
    } else {
      result = await updateHealthObservation(report.id, {
        observation,
        actionTaken,
        consumptionType,
        measurement,
        quantity,
        date: dateOverride,
      })
    }

    if (result) setError(result)
    else onSaved()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border bg-background/80 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium">
            Correct {sectionMeta[section].title.toLowerCase()} — day{' '}
            {report.productionDay ?? ethioDate(report.date)}
          </p>
          <p className="text-xs text-muted-foreground">
            {shedName(report.shedId, sheds)} ·{' '}
            {batchName(report.batchId, batches)} · {ethioDate(report.date)}
          </p>
          <p className="mt-1 text-xs font-medium text-primary">
            Saving sends this day back to the manager for approval.
          </p>
        </div>
        <StatusBadge status={report.status} />
      </div>

      {section !== 'chicken' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="entry-date">Record date</Label>
            <Input
              id="entry-date"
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
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground sm:self-start">
            The chosen date applies to this whole day record. Changing it sends
            the record back for manager approval.
          </p>
        </div>
      ) : null}

      {section === 'chicken' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberInput id="entry-opening" label="Opening population" value={openingCount} onChange={setOpeningCount} />
          <NumberInput id="entry-received" label="Chickens received" value={received} onChange={setReceived} />
          <NumberInput id="entry-sold" label="Sold or transferred" value={soldOrTransferred} onChange={setSoldOrTransferred} />
          <div className="space-y-2">
            <Label htmlFor="entry-closing">Closing population</Label>
            <Input id="entry-closing" value={closingCount} readOnly />
          </div>
        </div>
      ) : null}

      {section === 'feed' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Dropdown
              id="entry-feed-type"
              label="Feed type"
              value={feedType}
              onChange={setFeedType}
              options={feedTypes}
            />
            <Dropdown
              id="entry-feed-kg"
              label="Daily consumption (kg)"
              value={consumedKg}
              onChange={(value) => setConsumedKg(Number(value))}
              options={feedOptions}
              formatOption={(option) => `${option} kg`}
            />
          </div>
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            {nextFeedStock === null
              ? 'The source did not record a remaining stock balance, so it stays “not recorded”.'
              : `Remaining stock updates automatically. New stock: ${nextFeedStock} kg.`}
          </p>
        </div>
      ) : null}

      {section === 'mortality' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Dropdown
            id="entry-mortality-count"
            label="Chickens died"
            value={died}
            onChange={(value) => setDied(Number(value))}
            options={diedOptions}
            formatOption={(option) => `${option} chickens`}
          />
          <Dropdown
            id="entry-mortality-cause"
            label="Cause"
            value={cause}
            onChange={setCause}
            options={mortalityCauses}
          />
        </div>
      ) : null}

      {section === 'health' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Dropdown
            id="entry-health-type"
            label="Type"
            value={consumptionType}
            onChange={setConsumptionType}
            options={healthTypes}
          />
          <Dropdown
            id="entry-health-measurement"
            label="Measurement"
            value={measurement}
            onChange={setMeasurement}
            options={healthMeasurements}
          />
          <div className="space-y-2">
            <Label htmlFor="entry-health-quantity">How many</Label>
            <Input
              id="entry-health-quantity"
              type="number"
              min={0}
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              required
            />
          </div>
        </div>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="sm" aria-label={`Save ${section} entry`}>
          <Send aria-hidden="true" />
          Save correction
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
