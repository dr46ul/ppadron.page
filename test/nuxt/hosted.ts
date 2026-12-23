import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'

/**
 * What a composable returns, called inside a mounted component the way
 * `Terminal` would call it: one with a mount hook does nothing but warn outside one.
 *
 * @example
 * hosted(useTheme).set('dark')
 */
export function hosted<T>(composable: () => T): T {
  const returned: T[] = []

  mount(defineComponent({
    setup() {
      returned.push(composable())
      return () => null
    },
  }))

  return returned[0]!
}
