import type { MonthDate } from '../data/experience'

/**
 * A stored month as an instant: its first, in UTC. A month has no time zone,
 * so whoever prints the instant prints it in UTC too, or anywhere west of
 * Greenwich it reads as the month before.
 */
export function monthInstant(month: MonthDate) {
  return new Date(`${month}-01T00:00:00Z`)
}
