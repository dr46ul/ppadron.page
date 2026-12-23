import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { hosted } from '~~/test/nuxt/hosted'
import { loadSpanish } from '~~/test/nuxt/messages'
import { useSettings } from '~/composables/useSettings'

describe('useSettings', () => {
  describe('the theme', () => {
    afterEach(() => {
      delete document.documentElement.dataset.theme
      localStorage.clear()
      clearNuxtState('theme')
    })

    function painted() {
      return document.documentElement.dataset.theme
    }

    it.each([
      { from: 'dark', shown: 'teletype' },
      { from: 'light', shown: 'terminal' },
    ] as const)('switches away from $from when asked for the other', ({ from, shown }) => {
      const settings = hosted(useSettings)
      settings.theme.value = from

      settings.change({ kind: 'theme', choice: 'toggle' })

      expect(painted()).toBe(shown)
    })

    it.each([
      { choice: 'light', shown: 'teletype' },
      { choice: 'dark', shown: 'terminal' },
    ] as const)('sets $choice by name, whichever was showing', ({ choice, shown }) => {
      const settings = hosted(useSettings)

      const after = (['dark', 'light'] as const).map((from) => {
        settings.theme.value = from
        settings.change({ kind: 'theme', choice })
        return painted()
      })

      expect(after).toEqual([shown, shown])
    })
  })

  describe('the Locale', () => {
    type Code = ReturnType<typeof useSettings>['locale']['value']

    beforeAll(loadSpanish)

    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(async () => {
      await switchTo('en')
      vi.useRealTimers()
    })

    function shown() {
      return useNuxtApp().$i18n.locale.value
    }

    /** Switches outside the settings, under the faked clock the navigation waits on. */
    async function switchTo(code: Code) {
      const switched = useNuxtApp().$i18n.setLocale(code)
      await vi.runAllTimersAsync()
      await switched
    }

    /** Asks for a Locale and lets the navigation it starts settle. */
    async function change(locale: Code | 'next') {
      hosted(useSettings).change({ kind: 'lang', locale })
      await vi.runAllTimersAsync()
    }

    it('moves to the next Locale', async () => {
      await change('next')

      expect(shown()).toBe('es')
    })

    it('comes back round to the first Locale from the last', async () => {
      await switchTo('es')

      await change('next')

      expect(shown()).toBe('en')
    })

    it.each(['es', 'en'] as const)('sets %s by its code, whichever was showing', async (code) => {
      const after = []
      for (const from of ['en', 'es'] as const) {
        await switchTo(from)
        await change(code)
        after.push(shown())
      }

      expect(after).toEqual([code, code])
    })

    it('goes to the Locale\'s own URL', async () => {
      await change('es')

      expect(useRoute().path).toBe('/es')
    })
  })
})
