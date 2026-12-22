import type { EnquiryDraft } from '#shared/enquiry'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useContactRoute } from '~~/test/nuxt/contact-route'
import { hosted } from '~~/test/nuxt/hosted'
import { loadSpanish } from '~~/test/nuxt/messages'

/**
 * Every test here calls `useSession()` in an empty host, which the theme's
 * mount hook needs, rather than reaching it through `Terminal`'s DOM.
 * `Terminal`'s own tests cover the wiring.
 */

useContactRoute()

/** A draft the delivery's rules accept, so a send gets as far as `sent`. */
function enquiry(overrides: Partial<EnquiryDraft> = {}): EnquiryDraft {
  return {
    name: 'Dana',
    email: 'dana@example.test',
    message: 'Can you help with a checkout that loses carts?',
    ...overrides,
  }
}

/** Slugs the real Content does not have: `useSession` only knows what it is handed. */
const SLUGS = ['kiln-and-ash', 'kelp-and-tar']

describe('useSession', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('exec', () => {
    it('ignores an empty command', () => {
      const session = hosted(() => useSession(SLUGS))
      const before = session.entries.value.length

      session.exec('')

      expect(session.entries.value.length).toBe(before)
    })

    it('ignores whitespace on its own', () => {
      const session = hosted(() => useSession(SLUGS))
      const before = session.entries.value.length

      session.exec('   \t  ')

      expect(session.entries.value.length).toBe(before)
    })

    it('echoes the command before it has any output', () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('help')

      expect(session.entries.value.at(-1)).toMatchObject({
        cmd: 'help',
        output: null,
        animate: true,
      })
    })

    it('prints what a canonical command asks for', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('cat ~/colophon')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)!.output).toBe('colophon')
    })

    it('echoes what the visitor typed, not what it resolved to', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('work')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)!.cmd).toBe('work')
    })

    it('looks for a command it does not have before reporting it', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('sudo rm -rf /')
      await vi.advanceTimersByTimeAsync(299)

      const justBefore = session.entries.value.at(-1)!.output

      await vi.advanceTimersByTimeAsync(1)

      expect([justBefore, session.entries.value.at(-1)!.output]).toEqual([null, 'unknown'])
    })
  })

  describe('reading one Role', () => {
    it('prints Role detail and records which Role it printed', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('cat ~/experience/kelp-and-tar')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)).toMatchObject({
        cmd: 'cat ~/experience/kelp-and-tar',
        output: 'role-detail',
        roleName: 'kelp-and-tar',
      })
    })

    it('opens a Role by slug through the Command, so it echoes and can be recalled', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.openRole('kiln-and-ash')
      await vi.runAllTimersAsync()

      const opened = session.entries.value.at(-1)
      session.recall(1)

      expect({ opened, recalled: session.input.value }).toEqual({
        opened: expect.objectContaining({
          cmd: 'cat ~/experience/kiln-and-ash',
          output: 'role-detail',
          roleName: 'kiln-and-ash',
        }),
        recalled: 'cat ~/experience/kiln-and-ash',
      })
    })

    it('prints a Role again when it is asked for again, up to the cap', async () => {
      const session = hosted(() => useSession(SLUGS))

      for (let i = 0; i < 12; i++) {
        session.exec('cat ~/experience/kiln-and-ash')
        await vi.runAllTimersAsync()
      }

      expect({
        length: session.entries.value.length,
        trimmed: session.trimmed.value,
        last: session.entries.value.at(-1),
      }).toEqual({
        length: session.scrollback,
        trimmed: 3,
        last: expect.objectContaining({ output: 'role-detail', roleName: 'kiln-and-ash' }),
      })
    })
  })

  describe('the seeded transcript', () => {
    it('opens with the whole tour already printed', () => {
      const session = hosted(() => useSession(SLUGS))

      expect(session.entries.value.map(entry => entry.output)).toEqual([
        'whoami',
        'experience',
        'recommendations',
        'contact',
        'colophon',
      ])
    })

    it('does not animate what the visitor did not run', () => {
      const session = hosted(() => useSession(SLUGS))

      expect(session.entries.value.every(entry => !entry.animate)).toBe(true)
    })

    it('echoes each seeded command by its canonical spelling', () => {
      const session = hosted(() => useSession(SLUGS))

      expect(session.entries.value.map(entry => entry.cmd)).toEqual([
        'whoami',
        'ls ~/experience',
        'cat ~/recommendations',
        'mail pavel',
        'cat ~/colophon',
      ])
    })

    it('opens with the banner showing and nothing dropped', () => {
      const session = hosted(() => useSession(SLUGS))

      expect(session.trimmed.value).toBe(0)
    })
  })

  describe('the scrollback cap', () => {
    /** `mail pavel` would filter the seeded form out and move the arithmetic. */
    async function overflow(session: ReturnType<typeof useSession>, runs: number) {
      for (let i = 0; i < runs; i++) {
        session.exec('help')
        await vi.runAllTimersAsync()
      }
    }

    it('grows up to the cap without dropping anything', async () => {
      const session = hosted(() => useSession(SLUGS))

      await overflow(session, 9)

      expect({ length: session.entries.value.length, trimmed: session.trimmed.value })
        .toEqual({ length: session.scrollback, trimmed: 0 })
    })

    it('holds at the cap and counts what it dropped', async () => {
      const session = hosted(() => useSession(SLUGS))

      await overflow(session, 12)

      expect({ length: session.entries.value.length, trimmed: session.trimmed.value })
        .toEqual({ length: session.scrollback, trimmed: 3 })
    })

    it('drops the oldest block first', async () => {
      const session = hosted(() => useSession(SLUGS))

      await overflow(session, 12)

      // Three gone means the transcript now opens on the fourth seeded block.
      expect(session.entries.value[0]!.cmd).toBe('mail pavel')
    })
  })

  describe('clear', () => {
    it('empties the scrollback', () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('clear')

      expect(session.entries.value).toEqual([])
    })

    it('forgets how many blocks were dropped', async () => {
      const session = hosted(() => useSession(SLUGS))

      for (let i = 0; i < 12; i++) {
        session.exec('help')
        await vi.runAllTimersAsync()
      }
      session.exec('clear')

      expect(session.trimmed.value).toBe(0)
    })

    it('leaves itself in the history', () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('clear')
      session.recall(1)

      expect(session.input.value).toBe('clear')
    })
  })

  describe('theme', () => {
    afterEach(() => {
      delete document.documentElement.dataset.theme
      localStorage.clear()
      clearNuxtState('theme')
    })

    function painted() {
      return document.documentElement.dataset.theme
    }

    it('switches dark to light when run on its own', () => {
      hosted(useTheme).set('dark')

      hosted(() => useSession(SLUGS)).exec('theme')

      expect(painted()).toBe('teletype')
    })

    it('switches light back to dark when run on its own', () => {
      hosted(useTheme).set('light')

      hosted(() => useSession(SLUGS)).exec('theme')

      expect(painted()).toBe('terminal')
    })

    it.each([
      { named: 'light', shown: 'teletype' },
      { named: 'dark', shown: 'terminal' },
    ])('sets $named by name, whichever was showing', ({ named, shown }) => {
      const session = hosted(() => useSession(SLUGS))
      const theme = hosted(useTheme)

      const after = (['dark', 'light'] as const).map((from) => {
        theme.set(from)
        session.exec(`theme ${named}`)
        return painted()
      })

      expect(after).toEqual([shown, shown])
    })

    it('prints nothing, because the page changing is the answer', () => {
      const session = hosted(() => useSession(SLUGS))
      const before = session.entries.value.length

      session.exec('theme')

      expect(session.entries.value.length).toBe(before)
    })

    it('leaves itself in the history as typed', () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('theme light')
      session.recall(1)

      expect(session.input.value).toBe('theme light')
    })

    it('empties the prompt', () => {
      const session = hosted(() => useSession(SLUGS))
      session.input.value = 'theme'

      session.exec(session.input.value)

      expect(session.input.value).toBe('')
    })
  })

  describe('lang', () => {
    const i18n = () => useNuxtApp().$i18n
    type Code = ReturnType<typeof i18n>['locale']['value']

    beforeAll(loadSpanish)

    /** Switches outside the Session, under the faked clock the navigation waits on. */
    async function switchTo(code: Code) {
      const switched = i18n().setLocale(code)
      await vi.runAllTimersAsync()
      await switched
    }

    afterEach(async () => {
      await switchTo('en')
    })

    /** Runs a command and lets the navigation it starts settle. */
    async function run(typed: string) {
      const session = hosted(() => useSession(SLUGS))
      session.exec(typed)
      await vi.runAllTimersAsync()
      return session
    }

    it('moves to the next Locale when run on its own', async () => {
      await run('lang')

      expect(i18n().locale.value).toBe('es')
    })

    it('comes back round to the first Locale from the last', async () => {
      await switchTo('es')

      await run('lang')

      expect(i18n().locale.value).toBe('en')
    })

    it.each(['es', 'en'] as const)('sets %s by its code, whichever was showing', async (code) => {
      const after = []
      for (const from of ['en', 'es'] as const) {
        await switchTo(from)
        await run(`lang ${code}`)
        after.push(i18n().locale.value)
      }

      expect(after).toEqual([code, code])
    })

    it('goes to the Locale\'s own URL', async () => {
      await run('lang es')

      expect(useRoute().path).toBe('/es')
    })

    it('prints nothing, because the page changing is the answer', async () => {
      const session = await run('lang')

      expect(session.entries.value.map(entry => entry.output)).toEqual([
        'whoami',
        'experience',
        'recommendations',
        'contact',
        'colophon',
      ])
    })

    it('leaves itself in the history as typed', async () => {
      const session = await run('lang es')
      session.recall(1)

      expect(session.input.value).toBe('lang es')
    })
  })

  describe('recognising', () => {
    it('knows a line it would act on or print an answer to, and no other', () => {
      const { recognises } = hosted(() => useSession(SLUGS))

      expect([
        'whoami',
        'reset',
        'lang es',
        `cat ~/experience/${SLUGS[0]}`,
        'cat ~/experience/nobody',
        'rm -rf ~',
      ].filter(recognises)).toEqual([
        'whoami',
        'reset',
        'lang es',
        `cat ~/experience/${SLUGS[0]}`,
      ])
    })
  })

  describe('reset', () => {
    it('puts the transcript back as it loaded', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('help')
      await vi.runAllTimersAsync()
      session.exec('clear')
      session.exec('reset')

      expect(session.entries.value.map(entry => entry.output)).toEqual([
        'whoami',
        'experience',
        'recommendations',
        'contact',
        'colophon',
      ])
    })

    it('forgets how many blocks were dropped', async () => {
      const session = hosted(() => useSession(SLUGS))

      for (let i = 0; i < 12; i++) {
        session.exec('help')
        await vi.runAllTimersAsync()
      }
      session.exec('reset')

      expect(session.trimmed.value).toBe(0)
    })

    it('leaves no trace of itself in the history', () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('whoami')
      session.exec('reset')
      session.recall(1)

      expect(session.input.value).toBe('')
    })

    it('empties a part-typed prompt', () => {
      const session = hosted(() => useSession(SLUGS))

      session.input.value = 'sudo '
      session.exec('reset')

      expect(session.input.value).toBe('')
    })

    it('throws away the Enquiry draft and its state', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.enquiry.edit(enquiry())
      await session.enquiry.submit()
      session.exec('reset')

      expect({ draft: session.enquiry.draft, state: session.enquiry.state })
        .toEqual({
          draft: { name: '', email: '', message: '' },
          state: 'idle',
        })
    })
  })

  describe('the enquiry form', () => {
    it('stays a singleton however often it is run', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.exec('mail pavel')
      await vi.runAllTimersAsync()
      session.exec('contact')
      await vi.runAllTimersAsync()

      const forms = session.entries.value.filter(
        entry => entry.output === 'contact',
      )

      expect(forms.length).toBe(1)
    })

    it('reopens on a clean slate after a sent Enquiry', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.enquiry.edit(enquiry())
      await session.enquiry.submit()

      const sent = session.enquiry.state

      session.exec('mail pavel')

      expect({ sent, draft: session.enquiry.draft, state: session.enquiry.state }).toEqual({
        sent: 'sent',
        draft: { name: '', email: '', message: '' },
        state: 'idle',
      })
    })

    it('keeps what the visitor had already typed', async () => {
      const session = hosted(() => useSession(SLUGS))

      session.enquiry.edit(enquiry({ message: 'half a thought' }))
      session.exec('mail pavel')
      await vi.runAllTimersAsync()

      expect(session.enquiry.draft.message).toBe('half a thought')
    })
  })

  describe('completion', () => {
    it('offers the path of a Role it was handed', () => {
      const session = hosted(() => useSession(SLUGS))
      session.input.value = 'cat ~/experience/ke'

      expect(session.completion.value).toBe('cat ~/experience/kelp-and-tar')
    })

    it('follows the prompt as it is typed', () => {
      const session = hosted(() => useSession(SLUGS))
      session.input.value = 'reco'
      const before = session.completion.value

      session.input.value = 'res'

      expect([before, session.completion.value]).toEqual(['recommendations', 'reset'])
    })

    it('leaves the prompt alone until it is applied', () => {
      const session = hosted(() => useSession(SLUGS))
      session.input.value = 'reco'

      expect({ completion: session.completion.value, input: session.input.value })
        .toEqual({ completion: 'recommendations', input: 'reco' })
    })
  })

  describe('recall', () => {
    function withHistory() {
      const session = hosted(() => useSession(SLUGS))
      session.exec('whoami')
      session.exec('help')

      return session
    }

    it('has nothing to recall on a fresh session', () => {
      const session = hosted(() => useSession(SLUGS))

      session.recall(1)

      expect(session.input.value).toBe('')
    })

    it('walks back through the history, most recent first', () => {
      const session = withHistory()

      const walked: string[] = []
      session.recall(1)
      walked.push(session.input.value)
      session.recall(1)
      walked.push(session.input.value)

      expect(walked).toEqual(['help', 'whoami'])
    })

    it('stops at the oldest command', () => {
      const session = withHistory()

      session.recall(1)
      session.recall(1)
      session.recall(1)

      expect(session.input.value).toBe('whoami')
    })

    it('walks forward to an empty prompt again', () => {
      const session = withHistory()

      session.recall(1)
      session.recall(1)
      session.recall(-1)
      const walked = [session.input.value]
      session.recall(-1)
      walked.push(session.input.value)

      expect(walked).toEqual(['help', ''])
    })

    it('stops at the empty prompt rather than wrapping round', () => {
      const session = withHistory()

      session.recall(-1)
      const walked = [session.input.value]
      session.recall(1)
      walked.push(session.input.value)

      expect(walked).toEqual(['', 'help'])
    })
  })

  describe('reduced motion', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    function prefersReducedMotion(reduce: boolean) {
      const matchMedia = vi.fn(() => ({ matches: reduce }))
      vi.stubGlobal('matchMedia', matchMedia)

      return matchMedia
    }

    it('prints without a think delay', async () => {
      const session = hosted(() => useSession(SLUGS))
      prefersReducedMotion(true)

      // Even `help`, the quickest command, normally takes a beat.
      session.exec('help')
      await vi.advanceTimersByTimeAsync(0)

      expect(session.entries.value.at(-1)!.output).toBe('help')
    })

    it('asks the visitor, rather than assuming', () => {
      const session = hosted(() => useSession(SLUGS))
      const matchMedia = prefersReducedMotion(true)

      session.exec('help')

      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    })

    it('jumps to the foot of the output instead of gliding', async () => {
      const session = hosted(() => useSession(SLUGS))
      prefersReducedMotion(true)
      const scrollTo = vi.fn()
      vi.stubGlobal('scrollTo', scrollTo)

      session.exec('help')
      await vi.runAllTimersAsync()

      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'auto' }),
      )
    })

    it('glides when the visitor has not asked it not to', async () => {
      const session = hosted(() => useSession(SLUGS))
      prefersReducedMotion(false)
      const scrollTo = vi.fn()
      vi.stubGlobal('scrollTo', scrollTo)

      session.exec('help')
      await vi.runAllTimersAsync()

      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'smooth' }),
      )
    })
  })

  describe('following the output', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    })

    /**
     * A page 5000px tall seen through an 800px window, so its foot is reached
     * at 4200. `top` is where the printed block starts on that page.
     */
    async function printBlockAt(top: number) {
      const block = document.createElement('div')
      const session: ReturnType<typeof useSession> = hosted(() => useSession(SLUGS, id => id === session.entries.value.at(-1)!.id
        ? block
        : undefined))
      vi.spyOn(document.body, 'scrollHeight', 'get').mockReturnValue(5000)
      vi.stubGlobal('innerHeight', 800)
      const scrollTo = vi.fn()
      vi.stubGlobal('scrollTo', scrollTo)

      session.exec('ls ~/experience')
      vi.spyOn(block, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ y: top, height: 5000 - top }))
      const scrollIntoView = vi.spyOn(block, 'scrollIntoView').mockImplementation(() => {})
      await vi.runAllTimersAsync()

      return {
        landedOnTop: scrollIntoView.mock.calls,
        lastScrollTo: scrollTo.mock.calls.at(-1),
      }
    }

    it('lands on the top of a block taller than the window, so it reads from its start', async () => {
      expect(await printBlockAt(1000)).toEqual({
        landedOnTop: [
          [
            { block: 'start', behavior: 'smooth' },
          ],
        ],
        lastScrollTo: [
          { top: 5000, behavior: 'smooth' },
        ],
      })
    })

    it('follows a block that fits to the foot of the page', async () => {
      expect(await printBlockAt(4500)).toEqual({
        landedOnTop: [],
        lastScrollTo: [
          { top: 5000, behavior: 'smooth' },
        ],
      })
    })
  })

  describe('a block dropped while the machine is still thinking', () => {
    it('prints nothing and does not fall over', async () => {
      const session = hosted(() => useSession(SLUGS))

      // Fifteen: enough overflow to drop the slow command before its timer fires.
      session.exec('cat ~/recommendations')
      for (let i = 0; i < 15; i++)
        session.exec('help')

      await vi.runAllTimersAsync()

      expect({
        length: session.entries.value.length,
        printed: session.entries.value.some(entry => entry.output === 'recommendations'),
      }).toEqual({ length: session.scrollback, printed: false })
    })
  })
})
