/**
 * Ethiopian Calendar conversion utilities.
 *
 * The Ethiopian calendar has 12 months of 30 days each, plus a short
 * 13th month (Pagume) of 5 or 6 days. New Year (Enkutatash) falls on
 * September 11 (or September 12 in a year preceding a Gregorian leap year).
 * The Ethiopian year is 7 or 8 years behind the Gregorian year depending
 * on whether the date is before or after Enkutatash.
 */

export const ETHIO_MONTH_NAMES = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Yekatit',
  'Megabit',
  'Miyazia',
  'Genbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const

export type EthiopianDate = {
  year: number
  month: number // 1-13 (13 = Pagume)
  day: number // 1-30 (1-5/6 for Pagume)
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

const isGregorianLeap = (year: number): boolean =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)

/** Day in September when the Ethiopian year begins. */
const enkutatashDay = (gregorianYear: number): number =>
  isGregorianLeap(gregorianYear + 1) ? 12 : 11

/** Gregorian year in which the given Ethiopian year began (around September). */
const ethiopianYearStartGregorian = (ethiopianYear: number): number =>
  ethiopianYear + 7

/**
 * Convert a Gregorian date to Ethiopian.
 */
export const gregorianToEthiopian = (
  year: number,
  month: number,
  day: number,
): EthiopianDate => {
  const newYearDay = enkutatashDay(year)
  const afterEnkutatash = month > 9 || (month === 9 && day >= newYearDay)

  const ethiopianYear = afterEnkutatash ? year - 7 : year - 8
  const startYear = afterEnkutatash ? year : year - 1
  const startDay = afterEnkutatash ? newYearDay : enkutatashDay(year - 1)

  const start = Date.UTC(startYear, 8, startDay)
  const current = Date.UTC(year, month - 1, day)
  const daysDiff = Math.floor((current - start) / MS_PER_DAY)

  let ethiopianMonth = Math.floor(daysDiff / 30) + 1
  let ethiopianDay = (daysDiff % 30) + 1

  if (ethiopianMonth > 12) {
    ethiopianMonth = 13 // Pagume
    ethiopianDay = daysDiff - 30 * 12 + 1
  }

  return { year: ethiopianYear, month: ethiopianMonth, day: ethiopianDay }
}

/** Convert `YYYY-MM-DD` string to Ethiopian. */
export const gregorianStringToEthiopian = (value: string): EthiopianDate | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return gregorianToEthiopian(Number(match[1]), Number(match[2]), Number(match[3]))
}

/**
 * Convert an Ethiopian date to Gregorian.
 */
export const ethiopianToGregorian = (
  ethiopianYear: number,
  ethiopianMonth: number,
  ethiopianDay: number,
): { year: number; month: number; day: number } => {
  const startYear = ethiopianYearStartGregorian(ethiopianYear)
  const start = Date.UTC(startYear, 8, enkutatashDay(startYear))
  const offset = (ethiopianMonth - 1) * 30 + (ethiopianDay - 1)
  const result = new Date(start + offset * MS_PER_DAY)

  return {
    year: result.getUTCFullYear(),
    month: result.getUTCMonth() + 1,
    day: result.getUTCDate(),
  }
}

/** Format an Ethiopian date as e.g. "29 Tahsas 2019". */
export const formatEthiopianDate = (
  ethiopianYear: number,
  ethiopianMonth: number,
  ethiopianDay: number,
): string => {
  const name = ETHIO_MONTH_NAMES[ethiopianMonth - 1] ?? 'Unknown'
  return `${ethiopianDay} ${name} ${ethiopianYear}`
}

/** Format a Gregorian `YYYY-MM-DD` date in the Ethiopian calendar. */
export const formatGregorianDateForEthiopian = (value: string): string => {
  const converted = gregorianStringToEthiopian(value)
  if (!converted) return value
  return formatEthiopianDate(converted.year, converted.month, converted.day)
}

/** Any stored date value — either a raw string or a `FarmDate`-shaped object. */
export type DateLike =
  | string
  | { original: string; calendar?: string | null }
  | null
  | undefined

/**
 * Normalize any stored date to a Gregorian `YYYY-MM-DD` key so dates from
 * different calendars can be compared, sorted and counted safely.
 *
 * The workbook stores Ethiopian dates as `YYYY-MM-DD` with
 * `calendar: 'ethiopian'` (e.g. `2019-03-18` = 18 Hidar 2019), while entries
 * added in the app store real Gregorian ISO dates. Passing the whole
 * `FarmDate` object preserves that distinction.
 */
export const toGregorianISO = (value: DateLike): string | null => {
  if (!value) return null
  const isObject = typeof value === 'object'
  const raw = isObject ? value.original : value
  const calendar = (isObject ? value.calendar : undefined) ?? 'gregorian'
  if (!raw) return null

  const text = raw.trim()
  let year = 0
  let month = 0
  let day = 0

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  const slashYmd = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(text)
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text)

  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else if (slashYmd) {
    year = Number(slashYmd[1])
    month = Number(slashYmd[2])
    day = Number(slashYmd[3])
  } else if (dmy) {
    year = Number(dmy[3])
    month = Number(dmy[2])
    day = Number(dmy[1])
  } else {
    return null
  }

  if (calendar === 'ethiopian') {
    const converted = ethiopianToGregorian(year, month, day)
    year = converted.year
    month = converted.month
    day = converted.day
  }

  const date = new Date(Date.UTC(year, month - 1, day))
  if (Number.isNaN(date.getTime())) return null
  return toISODate(date)
}

/**
 * Universal date display helper — converts any stored date to Ethiopian
 * calendar for display. Pass the full `FarmDate` object when available so
 * workbook dates are read in their original (Ethiopian) calendar.
 * Non-date labels are returned unchanged so imported text stays intact.
 */
export const ethioDate = (value: DateLike, calendar?: string): string => {
  if (!value) return '—'
  const isObject = typeof value === 'object'
  const raw = isObject ? value.original : value
  if (!raw) return '—'

  const iso = toGregorianISO(
    isObject ? value : { original: raw, calendar: calendar ?? 'gregorian' },
  )
  if (!iso) return raw
  const converted = gregorianStringToEthiopian(iso)
  return converted ? formatEthiopianDate(converted.year, converted.month, converted.day) : raw
}

/** Format a Gregorian date (y, m, d) in the Ethiopian calendar. */
export const formatGregorianPartsForEthiopian = (
  year: number,
  month: number,
  day: number,
): string => {
  const converted = gregorianToEthiopian(year, month, day)
  return formatEthiopianDate(converted.year, converted.month, converted.day)
}

/** Convert a `YYYY-MM-DD` string to a Date at UTC midnight. */
export const parseGregorianDate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return Number.isNaN(date.getTime()) ? null : date
}

/** Format a Date as `YYYY-MM-DD`. */
export const toISODate = (date: Date): string => date.toISOString().slice(0, 10)

/**
 * Today's date as `YYYY-MM-DD`, using the local calendar day.
 *
 * `toISODate(new Date())` would give the UTC day, which is still yesterday for
 * the first few hours of the morning in Ethiopia (UTC+3) and would make the
 * countdown run one day behind. Reading the local parts keeps "today" correct.
 */
export const todayISO = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Whole days between two `YYYY-MM-DD` dates (target - from). */
export const daysBetween = (fromISO: string, targetISO: string): number => {
  const from = parseGregorianDate(fromISO)
  const target = parseGregorianDate(targetISO)
  if (!from || !target) return 0
  return Math.round((target.getTime() - from.getTime()) / MS_PER_DAY)
}

/** Add whole days to a `YYYY-MM-DD` date. */
export const addDays = (iso: string, days: number): string => {
  const date = parseGregorianDate(iso)
  if (!date) return iso
  return toISODate(new Date(date.getTime() + days * MS_PER_DAY))
}
