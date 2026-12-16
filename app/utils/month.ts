import type { MonthDate } from '../data/experience'

/**
 * Print the result in UTC too: anywhere west of Greenwich it reads as the
 * month before.
 *
 * @example monthInstant('2023-06') // 2023-06-01T00:00:00.000Z
 */
export function monthInstant(month: MonthDate) {
  return new Date(`${month}-01T00:00:00Z`)
}
