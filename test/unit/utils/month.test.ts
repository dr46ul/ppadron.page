import type { MonthDate } from '../../../app/data/experience'
import { describe, expect, it } from 'vitest'
import { monthInstant } from '../../../app/utils/month'

describe('monthInstant', () => {
  it('is the first instant of the month in UTC', () => {
    expect(monthInstant('2023-06').toISOString()).toBe('2023-06-01T00:00:00.000Z')
  })

  it('places January and December in their own year', () => {
    expect((['2005-01', '2039-12'] satisfies MonthDate[]).map(month => monthInstant(month).toISOString()))
      .toEqual(['2005-01-01T00:00:00.000Z', '2039-12-01T00:00:00.000Z'])
  })
})
