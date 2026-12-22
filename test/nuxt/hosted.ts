import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'

/**
 * What a composable returns, called inside a mounted component the way
 * `Terminal` calls it: one with a mount hook does nothing but warn outside one.
 *
 * @example
 * hosted(() => useSession(['kiln-and-ash'])).exec('help')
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
