import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, ImageOff, Loader2, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate, todayISO, toGregorianISO } from '@/lib/ethiopianCalendar'
import { photoFileToDataUrl } from '@/lib/image'
import type { WeeklyGrowthRecord } from '@/types/farm'

/** Edit a weekly weight check, replace its photo, or remove the photo. */
export function WeeklyGrowthForm({
  report,
  onCancel,
  onSaved,
}: {
  report: WeeklyGrowthRecord
  onCancel: () => void
  onSaved: () => void
}) {
  const { updateWeeklyGrowth } = useFarmData()
  const [weekNumber, setWeekNumber] = useState(report.weekNumber)
  const [date, setDate] = useState(
    () => toGregorianISO(report.date) ?? report.date.original,
  )
  const [averageWeight, setAverageWeight] = useState(report.averageWeight)
  const [weightUnit, setWeightUnit] = useState<'g' | 'kg'>(report.weightUnit)
  const [sampleCount, setSampleCount] = useState(report.sampleCount)
  const [photoDataUrl, setPhotoDataUrl] = useState(report.photoDataUrl ?? '')
  const [notes, setNotes] = useState(report.notes)
  const [error, setError] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoBusy(true)
    setError(null)
    try {
      setPhotoDataUrl(await photoFileToDataUrl(file))
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The photo could not be added.',
      )
    } finally {
      setPhotoBusy(false)
      event.target.value = ''
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const result = await updateWeeklyGrowth(report.id, {
      weekNumber,
      date,
      averageWeight,
      weightUnit,
      sampleCount,
      photoDataUrl: photoDataUrl || undefined,
      notes,
    })
    if (result) setError(result)
    else onSaved()
  }

  return (
    <form className="space-y-4 rounded-lg border bg-background p-4" onSubmit={handleSubmit}>
      <div>
        <p className="text-sm font-medium">
          Correct weekly check — week {report.weekNumber}
        </p>
        <p className="mt-1 text-xs font-medium text-primary">
          Saving sends this weekly check back to the manager for approval.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="weekly-week">Week</Label>
          <Input
            id="weekly-week"
            type="number"
            min={1}
            value={weekNumber}
            onChange={(event) => setWeekNumber(Number(event.target.value))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="weekly-date">Check date</Label>
          <Input
            id="weekly-date"
            type="date"
            value={date}
            max={todayISO()}
            onChange={(event) => setDate(event.target.value)}
            required
          />
          <p className="text-xs font-medium text-emerald-700">{ethioDate(date)}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="weekly-sample">Chickens sampled</Label>
          <Input
            id="weekly-sample"
            type="number"
            min={1}
            value={sampleCount}
            onChange={(event) => setSampleCount(Number(event.target.value))}
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="weekly-weight">Average weight</Label>
          <Input
            id="weekly-weight"
            type="number"
            min={0}
            step="0.01"
            value={averageWeight}
            onChange={(event) => setAverageWeight(Number(event.target.value))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="weekly-unit">Unit</Label>
          <Select
            id="weekly-unit"
            value={weightUnit}
            onChange={(event) => setWeightUnit(event.target.value as 'g' | 'kg')}
          >
            <option value="g">g</option>
            <option value="kg">kg</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="weekly-photo">Replace photo</Label>
          <Input
            id="weekly-photo"
            type="file"
            accept="image/*"
            onChange={(event) => void handlePhotoChange(event)}
            disabled={photoBusy}
          />
        </div>
      </div>
      {photoBusy ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Preparing photo…
        </p>
      ) : photoDataUrl ? (
        <div className="flex flex-col gap-3 rounded-md border bg-muted/30 p-2 sm:flex-row sm:items-center">
          <img
            src={photoDataUrl}
            alt="Weekly growth check"
            className="max-h-32 rounded object-cover"
          />
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              Photo attached to this weekly check.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit text-destructive"
              onClick={() => setPhotoDataUrl('')}
            >
              <ImageOff aria-hidden="true" />
              Remove photo
            </Button>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Camera className="size-4" aria-hidden="true" />
          Add a weekly photo of the chickens or scale.
        </p>
      )}
      <div className="space-y-2">
        <Label htmlFor="weekly-notes">Notes</Label>
        <Input
          id="weekly-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Optional note about the weekly check"
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={photoBusy}>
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
