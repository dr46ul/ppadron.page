import type { MonthDate, Role } from '~/data/experience'

type Dates = Pick<Role, 'from' | 'to'>

/**
 * A Role's dates as the Session's Locale writes them. The year range's Message
 * takes an em dash and the month range's an en dash on purpose: the Experience
 * column and Role detail have always been set that way.
 */
export function useRolePeriod() {
  const { d, t } = useI18n()

  /** In UTC, the zone `monthInstant` places a month in. */
  function write(date: MonthDate | null, key: 'year' | 'monthYear') {
    if (date === null)
      return t('period.now')
    return d(monthInstant(date), { key, timeZone: 'UTC' })
  }

  return {
    years: ({ from, to }: Dates) => t('period.years', {
      from: write(from, 'year'),
      to: write(to, 'year'),
    }),
    months: ({ from, to }: Dates) => t('period.months', {
      from: write(from, 'monthYear'),
      to: write(to, 'monthYear'),
    }),
  }
}
