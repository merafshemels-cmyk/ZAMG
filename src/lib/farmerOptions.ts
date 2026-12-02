/** Simple, farmer-friendly dropdown choices used by the quick entry forms. */

export const mortalityAgeBands = [
  '1–7 days',
  '8–14 days',
  '15–21 days',
  '22–28 days',
  '29–35 days',
  '36–42 days',
  '43–49 days',
  '50+ days',
] as const

export const mortalityCauses = [
  'Not observed',
  'Feed or water issue',
  'Disease signs',
  'Heat or cold stress',
  'Injury',
  'Other',
] as const

export const feedTypes = [
  'Broiler starter',
  'Broiler grower',
  'Broiler finisher',
  'Layer mash',
  'Other',
] as const

export const healthTypes = ['Vitamin', 'Medicine'] as const

export const healthMeasurements = ['ml', 'g', 'tablet', 'sachet', 'dose'] as const

export const feedKgOptions = [
  0, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300,
] as const

export function ageBandForDays(days?: number): string {
  if (!days || days <= 7) return mortalityAgeBands[0]
  if (days <= 14) return mortalityAgeBands[1]
  if (days <= 21) return mortalityAgeBands[2]
  if (days <= 28) return mortalityAgeBands[3]
  if (days <= 35) return mortalityAgeBands[4]
  if (days <= 42) return mortalityAgeBands[5]
  if (days <= 49) return mortalityAgeBands[6]
  return mortalityAgeBands[7]
}
