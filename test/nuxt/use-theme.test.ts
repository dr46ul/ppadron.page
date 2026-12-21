import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTheme } from '~/composables/useTheme'
import { hosted } from './hosted'

const html = document.documentElement

function systemPrefers(scheme: 'dark' | 'light') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === `(prefers-color-scheme: ${scheme})`,
  }))
}

describe('useTheme', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    delete html.dataset.theme
    localStorage.clear()
    clearNuxtState('theme')
  })

  describe('learning what the page was painted in', () => {
    it('reads a choice the head script applied as that choice', () => {
      systemPrefers('dark')
      html.dataset.theme = 'teletype'
      const theme = hosted(useTheme)

      expect(theme.choice.value).toBe('light')
    })

    it('reads a page painted by the stylesheet alone as following the system', () => {
      const earlier = hosted(useTheme)
      earlier.set('dark')
      delete html.dataset.theme

      const theme = hosted(useTheme)

      expect(theme.choice.value).toBe('system')
    })

    it('reads an attribute that is not one of the themes as following the system', () => {
      html.dataset.theme = 'dracula'
      const theme = hosted(useTheme)

      expect(theme.choice.value).toBe('system')
    })

    it('leaves the attribute off when following the system', () => {
      systemPrefers('light')

      hosted(useTheme)

      expect(html.dataset.theme).toBeUndefined()
    })
  })

  describe('choosing', () => {
    it.each([
      { choice: 'light', painted: 'teletype' },
      { choice: 'dark', painted: 'terminal' },
    ] as const)('repaints the page in $choice', ({ choice, painted }) => {
      const theme = hosted(useTheme)

      theme.set(choice)

      expect(html.dataset.theme).toBe(painted)
    })

    it('keeps the choice for the next visit', () => {
      const theme = hosted(useTheme)

      theme.set('light')

      expect(localStorage.getItem('theme')).toBe('teletype')
    })

    it.each(['light', 'dark', 'system'] as const)('reports %s once it is chosen', (choice) => {
      const theme = hosted(useTheme)

      theme.set(choice)

      expect(theme.choice.value).toBe(choice)
    })

    it('is one state, whoever asks for it', () => {
      const one = hosted(useTheme)
      const other = hosted(useTheme)

      one.set('light')

      expect(other.choice.value).toBe('light')
    })

    it('still repaints when storage refuses the write', () => {
      const theme = hosted(useTheme)
      vi.stubGlobal('localStorage', {
        setItem: () => {
          throw new DOMException('full', 'QuotaExceededError')
        },
      })

      theme.set('light')

      expect(html.dataset.theme).toBe('teletype')
    })
  })

  describe('following the system', () => {
    it('hands the page back to the stylesheet\'s own query', () => {
      const theme = hosted(useTheme)
      theme.set('light')

      theme.set('system')

      expect(html.dataset.theme).toBeUndefined()
    })

    it('forgets the theme kept for the next visit', () => {
      const theme = hosted(useTheme)
      theme.set('light')

      theme.set('system')

      expect(localStorage.getItem('theme')).toBeNull()
    })

    it('still hands the page back when storage refuses the removal', () => {
      const theme = hosted(useTheme)
      theme.set('light')
      vi.stubGlobal('localStorage', {
        removeItem: () => {
          throw new DOMException('denied', 'SecurityError')
        },
      })

      theme.set('system')

      expect(html.dataset.theme).toBeUndefined()
    })
  })

  describe('toggling', () => {
    it.each([
      { from: 'dark', kept: 'teletype', choice: 'light' },
      { from: 'light', kept: 'terminal', choice: 'dark' },
    ] as const)('switches from a chosen $from and keeps $choice', ({ from, kept, choice }) => {
      const theme = hosted(useTheme)
      theme.set(from)

      theme.toggle()

      expect({
        painted: html.dataset.theme,
        kept: localStorage.getItem('theme'),
        choice: theme.choice.value,
      }).toEqual({ painted: kept, kept, choice })
    })

    it.each([
      { system: 'dark', painted: 'teletype' },
      { system: 'light', painted: 'terminal' },
    ] as const)('switches away from the $system the system shows', ({ system, painted }) => {
      systemPrefers(system)
      const theme = hosted(useTheme)

      theme.toggle()

      expect(html.dataset.theme).toBe(painted)
    })

    it.each([
      { before: 'dark', after: 'light', painted: 'terminal' },
      { before: 'light', after: 'dark', painted: 'teletype' },
    ] as const)('switches away from $after when the system changed from $before after mount', ({ before, after, painted }) => {
      systemPrefers(before)
      const theme = hosted(useTheme)
      systemPrefers(after)

      theme.toggle()

      expect(html.dataset.theme).toBe(painted)
    })

    it('switches away from the system when the attribute is not one of the themes', () => {
      systemPrefers('light')
      html.dataset.theme = 'dracula'
      const theme = hosted(useTheme)

      theme.toggle()

      expect(html.dataset.theme).toBe('terminal')
    })
  })
})
