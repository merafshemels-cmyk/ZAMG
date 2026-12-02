/** Split IDs into PostgREST-safe `in()` batches. */
export function chunks<T>(items: T[], size = 100): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size))
  }
  return result
}

export const PAGE_SIZE = 200
