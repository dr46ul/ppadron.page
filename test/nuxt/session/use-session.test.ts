import type { EnquiryDraft } from '#shared/enquiry'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useContactRoute } from '~~/test/nuxt/contact-route'

/**
 * Every test here calls `useSession()` by itself, with the settings and the
 * window it would move replaced by a record of what it asked them for.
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

function startSession() {
  const changeSetting = vi.fn()
  const moves: string[] = []
  const session = useSession({
    roleSlugs: SLUGS,
    localeCodes: ['en', 'es'],
    changeSetting,
    following: {
      toTop: async () => void moves.push('top'),
      toFoot: async () => void moves.push('foot'),
      toPrinted: async id => void moves.push(`block ${id}`),
    },
  })

  return { ...session, changeSetting, moves }
}

describe('useSession', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('exec', () => {
    it('ignores an empty command', () => {
      const session = startSession()
      const before = session.entries.value.length

      session.exec('')

      expect(session.entries.value.length).toBe(before)
    })

    it('ignores whitespace on its own', () => {
      const session = startSession()
      const before = session.entries.value.length

      session.exec('   \t  ')

      expect(session.entries.value.length).toBe(before)
    })

    it('echoes the command before it has any output', () => {
      const session = startSession()

      session.exec('help')

      expect(session.entries.value.at(-1)).toMatchObject({
        cmd: 'help',
        output: null,
        animate: true,
      })
    })

    it('prints what a canonical command asks for', async () => {
      const session = startSession()

      session.exec('cat ~/colophon')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)!.output).toBe('colophon')
    })

    it('echoes what the visitor typed, not what it resolved to', async () => {
      const session = startSession()

      session.exec('work')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)!.cmd).toBe('work')
    })

    it('looks for a command it does not have before reporting it', async () => {
      const session = startSession()

      session.exec('sudo rm -rf /')
      await vi.advanceTimersByTimeAsync(299)

      const justBefore = session.entries.value.at(-1)!.output

      await vi.advanceTimersByTimeAsync(1)

      expect([justBefore, session.entries.value.at(-1)!.output]).toEqual([null, 'unknown'])
    })
  })

  describe('reading one Role', () => {
    it('prints Role detail and records which Role it printed', async () => {
      const session = startSession()

      session.exec('cat ~/experience/kelp-and-tar')
      await vi.runAllTimersAsync()

      expect(session.entries.value.at(-1)).toMatchObject({
        cmd: 'cat ~/experience/kelp-and-tar',
        output: 'role-detail',
        roleName: 'kelp-and-tar',
      })
    })

    it('opens a Role by slug through the Command, so it echoes and can be recalled', async () => {
      const session = startSession()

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
      const session = startSession()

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
      const session = startSession()

      expect(session.entries.value.map(entry => entry.output)).toEqual([
        'whoami',
        'experience',
        'recommendations',
        'contact',
        'colophon',
      ])
    })

    it('does not animate what the visitor did not run', () => {
      const session = startSession()

      expect(session.entries.value.every(entry => !entry.animate)).toBe(true)
    })

    it('echoes each seeded command by its canonical spelling', () => {
      const session = startSession()

      expect(session.entries.value.map(entry => entry.cmd)).toEqual([
        'whoami',
        'ls ~/experience',
        'cat ~/recommendations',
        'mail pavel',
        'cat ~/colophon',
      ])
    })

    it('opens with the banner showing and nothing dropped', () => {
      const session = startSession()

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
      const session = startSession()

      await overflow(session, 9)

      expect({ length: session.entries.value.length, trimmed: session.trimmed.value })
        .toEqual({ length: session.scrollback, trimmed: 0 })
    })

    it('holds at the cap and counts what it dropped', async () => {
      const session = startSession()

      await overflow(session, 12)

      expect({ length: session.entries.value.length, trimmed: session.trimmed.value })
        .toEqual({ length: session.scrollback, trimmed: 3 })
    })

    it('drops the oldest block first', async () => {
      const session = startSession()

      await overflow(session, 12)

      // Three gone means the transcript now opens on the fourth seeded block.
      expect(session.entries.value[0]!.cmd).toBe('mail pavel')
    })
  })

  describe('clear', () => {
    it('empties the scrollback', () => {
      const session = startSession()

      session.exec('clear')

      expect(session.entries.value).toEqual([])
    })

    it('forgets how many blocks were dropped', async () => {
      const session = startSession()

      for (let i = 0; i < 12; i++) {
        session.exec('help')
        await vi.runAllTimersAsync()
      }
      session.exec('clear')

      expect(session.trimmed.value).toBe(0)
    })

    it('leaves itself in the history', () => {
      const session = startSession()

      session.exec('clear')
      session.recall(1)

      expect(session.input.value).toBe('clear')
    })
  })

  describe('a line that changes a setting', () => {
    it.each([
      {
        line: 'theme',
        setting: { kind: 'theme', choice: 'toggle' },
      },
      {
        line: 'theme light',
        setting: { kind: 'theme', choice: 'light' },
      },
      {
        line: 'lang',
        setting: { kind: 'lang', locale: 'next' },
      },
      {
        line: 'lang es',
        setting: { kind: 'lang', locale: 'es' },
      },
    ])('asks for the change named by $line', ({ line, setting }) => {
      const session = startSession()

      session.exec(line)

      expect(session.changeSetting.mock.calls).toMatchObject([
        [setting],
      ])
    })

    it.each(['theme light', 'lang es'])('prints nothing for `%s`, because the page changing is the answer', async (line) => {
      const session = startSession()

      session.exec(line)
      await vi.runAllTimersAsync()

      expect(session.entries.value.map(entry => entry.output)).toEqual([
        'whoami',
        'experience',
        'recommendations',
        'contact',
        'colophon',
      ])
    })

    it.each(['theme light', 'lang es'])('leaves `%s` in the history as typed', (line) => {
      const session = startSession()

      session.exec(line)
      session.recall(1)

      expect(session.input.value).toBe(line)
    })

    it('empties the prompt', () => {
      const session = startSession()
      session.input.value = 'theme'

      session.exec(session.input.value)

      expect(session.input.value).toBe('')
    })
  })

  describe('recognising', () => {
    it('knows a line it would act on or print an answer to, and no other', () => {
      const { recognises } = startSession()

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
      const session = startSession()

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
      const session = startSession()

      for (let i = 0; i < 12; i++) {
        session.exec('help')
        await vi.runAllTimersAsync()
      }
      session.exec('reset')

      expect(session.trimmed.value).toBe(0)
    })

    it('leaves no trace of itself in the history', () => {
      const session = startSession()

      session.exec('whoami')
      session.exec('reset')
      session.recall(1)

      expect(session.input.value).toBe('')
    })

    it('empties a part-typed prompt', () => {
      const session = startSession()

      session.input.value = 'sudo '
      session.exec('reset')

      expect(session.input.value).toBe('')
    })

    it('throws away the Enquiry draft and its state', async () => {
      const session = startSession()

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
      const session = startSession()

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
      const session = startSession()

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
      const session = startSession()

      session.enquiry.edit(enquiry({ message: 'half a thought' }))
      session.exec('mail pavel')
      await vi.runAllTimersAsync()

      expect(session.enquiry.draft.message).toBe('half a thought')
    })
  })

  describe('completion', () => {
    it('offers the path of a Role it was handed', () => {
      const session = startSession()
      session.input.value = 'cat ~/experience/ke'

      expect(session.completion.value).toBe('cat ~/experience/kelp-and-tar')
    })

    it('follows the prompt as it is typed', () => {
      const session = startSession()
      session.input.value = 'reco'
      const before = session.completion.value

      session.input.value = 'res'

      expect([before, session.completion.value]).toEqual(['recommendations', 'reset'])
    })

    it('leaves the prompt alone until it is applied', () => {
      const session = startSession()
      session.input.value = 'reco'

      expect({ completion: session.completion.value, input: session.input.value })
        .toEqual({ completion: 'recommendations', input: 'reco' })
    })
  })

  describe('recall', () => {
    function withHistory() {
      const session = startSession()
      session.exec('whoami')
      session.exec('help')

      return session
    }

    it('has nothing to recall on a fresh session', () => {
      const session = startSession()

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
      const session = startSession()
      prefersReducedMotion(true)

      // Even `help`, the quickest command, normally takes a beat.
      session.exec('help')
      await vi.advanceTimersByTimeAsync(0)

      expect(session.entries.value.at(-1)!.output).toBe('help')
    })

    it('asks the visitor, rather than assuming', () => {
      const session = startSession()
      const matchMedia = prefersReducedMotion(true)

      session.exec('help')

      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    })
  })

  describe('following the output', () => {
    it('goes to the foot for the echo, then to the block once it has printed', async () => {
      const session = startSession()

      session.exec('help')
      const echoed = [...session.moves]
      await vi.runAllTimersAsync()

      expect({ echoed, printed: session.moves }).toEqual({
        echoed: ['foot'],
        printed: ['foot', `block ${session.entries.value.at(-1)!.id}`],
      })
    })

    it.each(['clear', 'reset'])('goes back to the top on `%s`', (line) => {
      const session = startSession()

      session.exec(line)

      expect(session.moves).toEqual(['top'])
    })

    it.each(['theme', 'lang'])('stays where it is on `%s`', (line) => {
      const session = startSession()

      session.exec(line)

      expect(session.moves).toEqual([])
    })
  })

  describe('a block dropped while the machine is still thinking', () => {
    it('prints nothing and does not fall over', async () => {
      const session = startSession()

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
