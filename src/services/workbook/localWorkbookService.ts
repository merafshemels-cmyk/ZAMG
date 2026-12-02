import { workbookSnapshot } from '@/data/workbookSnapshot'
import type { FarmSnapshot } from '@/types/farm'

/**
 * Local Excel-backed data source. The generated snapshot is immutable source
 * data; each load returns a deep copy so in-session edits cannot corrupt it.
 */
export function loadWorkbookSnapshot(): FarmSnapshot {
  return structuredClone(workbookSnapshot)
}
