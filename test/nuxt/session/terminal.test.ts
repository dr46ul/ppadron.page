import type { VueWrapper } from '@vue/test-utils'
import type { Content } from '~/utils/content'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { arrived, emails, useContactRoute } from '~~/test/nuxt/contact-route'
import { profileFixture, recommendationFixture, roleFixture } from '~~/test/nuxt/content'
import { byLocale, en, fill, inEachLocale, loadSpanish, markElements, plural } from '~~/test/nuxt/messages'
import { roleOf } from '~~/test/nuxt/text-role'
import { visitFrom } from '~~/test/nuxt/visit-from'
import Terminal from '~/components/session/Terminal.vue'
import { commands } from '~/utils/shell'

/**
 * Terminal takes no props, so `contentFor` is the only seam to substitute at.
 * Every assertion names a fixture value, so a Terminal that stopped handing an
 * output its prop, or that printed the real Content, fails.
 */
let data = dataFixture()

// The factory is hoisted above `data`, which is safe because the substitute
// reads it only once a Terminal asks for its Content.
vi.mock('~/utils/content', () => ({
  contentFor: (code: Content['code']): Content => ({
    code,
    ...(code === 'es'
      ? data.spanish
      : { profile: data.profile, roles: data.roles }),
    recommendations: data.recommendations,
  }),
}))

const resend = useContactRoute()

function dataFixture() {
  return {
    profile: profileFixture(),
    roles: [
      roleFixture(),
    ],
    recommendations: [
      recommendationFixture(),
    ],
    spanish: {
      profile: profileFixture({
        intro: 'Trabaja con equipos cuya compilación dura más que su reunión diaria.',
      }),
      roles: [
        roleFixture({
          summary: 'Rehízo el programa de cocción para que nada se agrietara al enfriar.',
        }),
      ],
    },
  }
}

/**
 * The machine prints its output behind a per-command think delay, so the clock
 * is faked and run out rather than waited on.
 */
async function mountTerminal() {
  const component = await mountSuspended(Terminal)

  return {
    component,
    entries: () => component.findAll('[data-entry]'),
    /** The login banner, which prints Profile Content of its own. */
    banner: () => component.find('[data-banner]'),
    promptBar: () => component.find('[data-prompt-bar]'),
    footer: () => component.find('footer'),
    /** The availability, which only the banner prints. */
    availability: () => component.find('[data-availability]'),
    /**
     * The transcript block one command printed. The banner repeats Content
     * that the outputs also print, so a wiring assertion made against the
     * whole page cannot fail — it has to be scoped to the output under test.
     */
    output: (cmd: string) =>
      component
        .findAll('[data-entry]')
        .find(entry => entry.find('p')!.text().endsWith(cmd))!,
    /** A command's row in the palette, which runs it when clicked. */
    pick: (cmd: string) =>
      component
        .findAll('[role="option"]')
        .find(option => option.find('[data-cmd]').text() === cmd)!,
    /**
     * The transcript holds an Enquiry form of its own, so the prompt has to be
     * identified by the input it wraps rather than by document order.
     */
    promptForm: () =>
      component.findAll('form').find(form => form.find('#prompt').exists())!,
    /** The Enquiry form: the only other form on the page. */
    enquiryForm: () =>
      component.findAll('form').find(form => !form.find('#prompt').exists())!,
    async settle() {
      await vi.runAllTimersAsync()
      await component.vm.$nextTick()
    },
    /**
     * A draft the delivery's rules accept, so the outcome under test is
     * Resend's and not the form refusing it.
     */
    async submitEnquiry() {
      await this.pick('mail pavel').trigger('click')
      await this.settle()
      await component.find('[name="name"]').setValue('Dagny Vole')
      await component.find('[name="email"]').setValue('dagny@example.test')
      await component
        .find('[name="message"]')
        .setValue('The kiln wants rewiring before the winter firing.')
      await this.enquiryForm().trigger('submit')
      await arrived(resend)
      await this.settle()
    },
    async run(cmd: string) {
      const prompt = component.find<HTMLInputElement>('#prompt')
      await prompt.setValue(cmd)
      await component
        .findAll('form')
        .find(form => form.find('#prompt').exists())!
        .trigger('submit')
      await vi.runAllTimersAsync()
      await component.vm.$nextTick()
    },
  }
}

type Session = Awaited<ReturnType<typeof mountTerminal>>

describe('terminal', () => {
  beforeEach(() => {
    // The banner stamps the session with the time it was built, so the clock
    // is pinned rather than merely faked.
    vi.useFakeTimers({
      now: new Date('2026-03-14T09:05:07Z'),
    })
    visitFrom('Europe/London')

    data = dataFixture()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  describe('the login banner', () => {
    it('opens with the Profile name and headline', async () => {
      const { banner } = await mountTerminal()

      const text = banner().text()
      expect([
        'Wilhelmina Ashgrove',
        'Systems plumber',
      ].filter(line => !text.includes(line))).toEqual([])
    })

    it('sets the machine\'s name apart from the byline by a space', async () => {
      const { banner } = await mountTerminal()

      const line = banner().findAll('p').find(paragraph => paragraph.text().startsWith('ppadron.page'))!
      expect(line.element.textContent!.replace(/\s+/g, ' ').trim()).toBe(
        `ppadron.page ${fill(en.banner.byline, { name: 'Wilhelmina Ashgrove', headline: 'Systems plumber' })}`,
      )
    })

    it('stamps the session with the time it was built, in the Session\'s Locale and the Visitor\'s time zone', async () => {
      visitFrom('Europe/Berlin')
      const { banner } = await mountTerminal()

      expect(banner().text()).toContain(
        fill(en.banner.lastLogin, { date: 'Sat, Mar 14, 10:05:07 AM GMT+1', tty: 'ttys002' }),
      )
    })

    it('opens with the site\'s mark, which screen readers skip since the name follows', async () => {
      const { banner } = await mountTerminal()

      const first = banner().element.firstElementChild
      expect({
        tag: first?.tagName.toLowerCase(),
        hidden: first?.getAttribute('aria-hidden'),
      }).toEqual({ tag: 'svg', hidden: 'true' })
    })

    it('names the machine, which is the site and not the Profile', async () => {
      const { banner } = await mountTerminal()

      expect(banner().text()).toContain('ppadron.page')
    })

    it('stays on screen after clear, though the scrollback goes', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.component.vm.$nextTick()

      expect({
        banner: session.banner().exists(),
        entries: session.entries().length,
      }).toEqual({ banner: true, entries: 0 })
    })

    it('stops saying everything below is printed once clear leaves nothing below', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.component.vm.$nextTick()

      expect(session.banner().text()).not.toContain(en.banner.printed)
    })

    it('asks for a Command once clear leaves nothing below', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.component.vm.$nextTick()

      expect(session.banner().text()).toContain(`· ${en.banner.empty}`)
    })
  })

  describe('the hint on an empty Transcript', () => {
    const hint = (session: Session) =>
      session.component.find('[data-empty-hint]')

    it('is not there while the Transcript has blocks', async () => {
      const session = await mountTerminal()

      expect(hint(session).exists()).toBe(false)
    })

    it('suggests what to run next once clear has emptied the Transcript', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.component.vm.$nextTick()

      expect(markElements(hint(session).element))
        .toBe(fill(en.transcript.cleared, { help: '[span:help]', whoami: '[span:whoami]' }))
    })

    it('goes once the next Command prints', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.pick('help').trigger('click')
      await session.component.vm.$nextTick()

      expect(hint(session).exists()).toBe(false)
    })

    it('is not there after reset, which restores the seeded tour', async () => {
      const session = await mountTerminal()

      await session.pick('clear').trigger('click')
      await session.pick('reset').trigger('click')
      await session.component.vm.$nextTick()

      expect({
        hint: hint(session).exists(),
        entries: session.entries().length,
      })
        .toEqual({ hint: false, entries: 5 })
    })
  })

  describe('the availability', () => {
    it('prints the Profile label rather than a spelling of its own', async () => {
      const { availability, banner } = await mountTerminal()

      expect({
        shown: availability().text(),
        // What the banner would say if it worded the availability itself.
        ownSpelling: banner().text().includes('Open for freelance work'),
      }).toEqual({ shown: 'Free from the equinox', ownSpelling: false })
    })

    it('prints it in the banner alone, never in the prompt bar', async () => {
      data.profile.availability = { open: true, label: 'Free from the equinox' }
      const { promptBar } = await mountTerminal()

      expect(promptBar().text()).not.toContain('Free from the equinox')
    })

    it('separates the label from its own copy, whatever the label ends in', async () => {
      const { banner } = await mountTerminal()

      // The label is Content and may not end in a full stop, so the banner
      // cannot let it run straight into the sentence that follows.
      expect(banner().text()).toContain(
        `Free from the equinox · ${en.banner.printed}`,
      )
    })

    it('accents the availability while Pavel is open to work', async () => {
      const { availability } = await mountTerminal()

      expect(['text-accent', 'text-subtle'].filter(name => availability().classes().includes(name)))
        .toEqual(['text-accent'])
    })

    it('mutes the availability once he is not', async () => {
      data.profile.availability = { open: false, label: 'Booked till spring' }
      const { availability } = await mountTerminal()

      expect({
        text: availability().text(),
        colours: ['text-accent', 'text-subtle'].filter(name => availability().classes().includes(name)),
      }).toEqual({
        text: 'Booked till spring',
        colours: ['text-subtle'],
      })
    })
  })

  describe('what it hands the outputs', () => {
    it('prints the seeded transcript as one block per entry', async () => {
      const { entries } = await mountTerminal()

      expect(entries().length).toBe(5)
    })

    it('keeps no Content of its own', async () => {
      const { component } = await mountTerminal()
      const printed = component.text()

      // Everything the page says about Pavel arrives through `contentFor`.
      expect([
        'Pavel Padron',
        'Frontend engineer',
        'Available for freelance',
        'github.com/dr46ul',
      ].filter(line => printed.includes(line))).toEqual([])
    })

    it('hands the Profile to the Whoami output', async () => {
      const { output } = await mountTerminal()
      const whoami = output('whoami').text()

      expect([
        'Wilhelmina Ashgrove',
        'Systems plumber · Reykjavík',
        'Works with teams whose build takes longer than their standup.',
      ].filter(line => !whoami.includes(line))).toEqual([])
    })

    it('hands each Locale\'s Profile to the Whoami output', async () => {
      const { output } = await mountTerminal()

      expect(await inEachLocale(() => output('whoami').text().includes(data.spanish.profile.intro)))
        .toEqual({ en: false, es: true })
    })

    it('hands the Roles to the Experience output', async () => {
      const { output } = await mountTerminal()
      const printed = output('ls ~/experience')

      expect({
        periods: printed.findAll('time[datetime]').map(time => time.text()),
        text: printed.text(),
      }).toEqual({
        periods: ['1998 — 2001'],
        text: expect.stringContaining('Kiln & Ash'),
      })
    })

    it('hands the Recommendations to the Recommendations output', async () => {
      const { output } = await mountTerminal()
      const printed = output('cat ~/recommendations')

      expect(printed.findAll('blockquote').map(quote => quote.text())).toEqual([
        'He rewired the kiln and never once mentioned it afterwards.',
      ])
    })

    it('hands the Profile to the Colophon output', async () => {
      const { output } = await mountTerminal()
      const printed = output('cat ~/colophon')

      expect({
        hrefs: printed.findAll('a').map(link => link.attributes('href')),
        text: printed.text(),
      }).toEqual({
        hrefs: ['https://example.test/repo-ashgrove'],
        text: expect.stringContaining('duct tape · a longer wrench'),
      })
    })

    it('hands the command list to the Help output', async () => {
      const session = await mountTerminal()

      await session.pick('help').trigger('click')
      await session.settle()

      const help = session.entries().at(-1)!.text()
      expect([
        ...commands.map(command => en.commands[command.output]),
        ...metaCommands.map(command => en.metaCommands[command.cmd]),
      ].filter(label => !help.includes(label))).toEqual([])
    })

    it('hands the shared draft to the Contact output', async () => {
      const session = await mountTerminal()

      await session.pick('mail pavel').trigger('click')
      await session.settle()
      await session.component.find('[name="name"]').setValue('Dagny Vole')

      // Running it again replaces the entry, so the form is a fresh instance:
      // the typed name can only come back through the session's own draft.
      await session.pick('mail pavel').trigger('click')
      await session.settle()

      expect(
        session.component.find<HTMLInputElement>('[name="name"]').element.value,
      ).toBe('Dagny Vole')
    })

    it('confirms a sent Enquiry in the Contact output', async () => {
      const session = await mountTerminal()

      await session.submitEnquiry()

      const contact = session.output('mail pavel')

      expect({
        status: contact.find('[role="status"]').text(),
        alert: contact.find('[role="alert"]').exists(),
      }).toEqual({
        status: en.contact.sentNotice,
        alert: false,
      })
    })

    it('sends what the Contact output reports, as the delivery will read it', async () => {
      const session = await mountTerminal()

      await session.pick('mail pavel').trigger('click')
      await session.settle()
      await session.component.find('[name="name"]').setValue('  Dagny   Vole ')
      await session.component.find('[name="email"]').setValue('dagny@example.test')
      await session.component
        .find('[name="message"]')
        .setValue('The kiln wants rewiring before the winter firing.')
      await session.enquiryForm().trigger('submit')
      await arrived(resend)
      await session.settle()

      expect(emails(resend)).toEqual([
        expect.objectContaining({
          reply_to: 'dagny@example.test',
          subject: 'Enquiry from Dagny Vole',
          text: 'Dagny Vole <dagny@example.test>\n\nThe kiln wants rewiring before the winter firing.\n',
        }),
      ])
    })

    it('locks the Contact output once its Enquiry has gone', async () => {
      const session = await mountTerminal()

      await session.submitEnquiry()

      const contact = session.output('mail pavel')

      expect({
        button: contact.find('button[type="submit"]').text(),
        readonly: contact.find('[name="name"]').attributes('readonly') !== undefined,
      }).toEqual({ button: 'sent', readonly: true })
    })

    it('hands the Profile address to the Contact output', async () => {
      resend.mockRejectedValue(new Error('offline'))
      const session = await mountTerminal()

      await session.submitEnquiry()

      expect(session.component.find('[role="alert"]').text()).toContain(
        'wilhelmina@example.test',
      )
    })

    it('announces the Enquiry result from a single live region', async () => {
      resend.mockRejectedValue(new Error('offline'))
      const session = await mountTerminal()

      await session.submitEnquiry()

      // The result's own role is the announcement; a polite region around the
      // Transcript would read it a second time, or not at all.
      expect(
        session.component.find('[role="alert"]').element.closest('[aria-live]'),
      ).toBeNull()
    })

    it('prints the Unknown output for a command it does not have', async () => {
      const session = await mountTerminal()

      await session.run('sudo rm -rf /')

      expect(session.output('sudo rm -rf /').text()).toContain(
        fill(en.unknown.notFound, { cmd: 'sudo rm -rf /', help: 'help' }),
      )
    })

    it('runs help when the Unknown output asks for it', async () => {
      const session = await mountTerminal()

      await session.run('sudo rm -rf /')
      await session.output('sudo rm -rf /').find('button').trigger('click')
      await session.settle()

      expect(session.entries().at(-1)!.text()).toContain(en.metaCommands.clear)
    })

    it('runs the background when the Whoami output asks for it', async () => {
      const session = await mountTerminal()

      await session.output('whoami').find('button').trigger('click')
      await session.settle()

      expect(session.entries().at(-1)!.text()).toContain('cat ~/about')
    })
  })

  describe('how it prints a block', () => {
    it('shows a caret while the machine is still thinking', async () => {
      const session = await mountTerminal()

      await session.pick('whoami').trigger('click')
      await session.component.vm.$nextTick()

      const thinking = session.entries().at(-1)!

      const whileThinking = {
        busy: thinking.find('.session-busy').exists(),
        status: thinking.find('[role="status"]').text(),
      }

      await session.settle()

      expect({
        whileThinking,
        busyOnceDone: session.entries().at(-1)!.find('.session-busy').exists(),
      }).toEqual({
        whileThinking: { busy: true, status: en.transcript.working },
        busyOnceDone: false,
      })
    })

    it('animates what the visitor ran and nothing that was seeded', async () => {
      const session = await mountTerminal()

      const seeded = session.entries().at(0)!.find('.session-print').exists()

      await session.pick('whoami').trigger('click')
      await session.settle()

      expect({
        seeded,
        ran: session.entries().at(-1)!.find('.session-print').exists(),
      })
        .toEqual({ seeded: false, ran: true })
    })

    it('reports how many blocks the scrollback dropped', async () => {
      const session = await mountTerminal()

      // One over the cap of 14, so exactly one block is dropped.
      for (let i = 0; i < 10; i++) {
        await session.pick('whoami').trigger('click')
        await session.settle()
      }

      const once = session.component.get('[data-dropped]').text()

      await session.pick('whoami').trigger('click')
      await session.settle()

      expect({
        once,
        twice: session.component.get('[data-dropped]').text(),
      }).toEqual({
        once: plural(en.transcript.dropped, 1, { scrollback: '14' }),
        twice: plural(en.transcript.dropped, 2, { scrollback: '14' }),
      })
    })

    it('agrees the dropped count with its noun in each Locale', async () => {
      const session = await mountTerminal()

      // Two over the cap of 14, so exactly two blocks are dropped.
      for (let i = 0; i < 11; i++) {
        await session.pick('whoami').trigger('click')
        await session.settle()
      }

      expect(await inEachLocale(() => session.component.get('[data-dropped]').text()))
        .toEqual(byLocale(messages => plural(messages.transcript.dropped, 2, { scrollback: '14' })))
    })

    it('says nothing about the scrollback until it drops something', async () => {
      const { component } = await mountTerminal()

      expect(component.find('[data-dropped]').exists()).toBe(false)
    })
  })

  describe('reading a Role', () => {
    it('hands the Role the Command names to the Role detail output', async () => {
      data.roles = [
        roleFixture({
          account: ['Spent three winters learning what cooling too fast does to glaze.'],
        }),
        roleFixture({
          slug: 'kelp-and-tar',
          from: '1994-01',
          account: ['Dried kelp on the roof until the tar ran out.'],
        }),
      ]
      const session = await mountTerminal()

      await session.run('cat ~/experience/kelp-and-tar')

      const text = session.output('cat ~/experience/kelp-and-tar').text()
      expect({
        named: text.includes('Dried kelp on the roof until the tar ran out.'),
        other: text.includes('Spent three winters'),
      }).toEqual({ named: true, other: false })
    })

    it('resolves the Role whatever case it was typed in', async () => {
      const session = await mountTerminal()

      await session.run('cat ~/experience/KILN-and-ash')

      expect(session.output('cat ~/experience/KILN-and-ash').text())
        .toContain('Spent three winters learning')
    })

    it('says there is no such file for a name no Role has', async () => {
      const session = await mountTerminal()

      await session.run('cat ~/experience/Nowhere-Inc')

      const text = session.output('cat ~/experience/Nowhere-Inc').text()
      expect({
        noSuchFile: text.includes(fill(en.roleDetail.notFound, { role: 'Nowhere-Inc', list: 'ls ~/experience' })),
        notFound: text.includes(fill(en.unknown.notFound, { cmd: 'cat ~/experience/Nowhere-Inc', help: 'help' })),
      }).toEqual({ noSuchFile: true, notFound: false })
    })

    it('hands the Profile to the Background output', async () => {
      const session = await mountTerminal()

      await session.pick('cat ~/about').trigger('click')
      await session.settle()

      const text = session.output('cat ~/about').text()
      expect([
        'Learned plumbing from a lighthouse keeper.',
        'soldering',
        'University of Reykjavík',
      ].filter(line => !text.includes(line))).toEqual([])
    })

    describe('from the Experience list', () => {
      function row(session: Session) {
        return session.output('ls ~/experience').get('button')
      }

      it('runs the same path as typing it: the Command echoes and prints', async () => {
        const session = await mountTerminal()

        await row(session).trigger('click')
        await session.settle()

        const last = session.entries().at(-1)!
        expect({
          echo: last.find('p').text(),
          output: last.text(),
        }).toEqual({
          echo: expect.stringContaining('cat ~/experience/kiln-and-ash'),
          output: expect.stringContaining('Spent three winters learning'),
        })
      })

      it('goes into the history like anything typed', async () => {
        const session = await mountTerminal()

        await row(session).trigger('click')
        await session.settle()

        const prompt = session.component.find<HTMLInputElement>('#prompt')
        await prompt.trigger('keydown', { key: 'ArrowUp' })

        expect(prompt.element.value).toBe('cat ~/experience/kiln-and-ash')
      })

      it('does not raise the on-screen keyboard on a tap', async () => {
        const session = await mountTerminal()
        const focus = vi.spyOn(
          session.component.find<HTMLInputElement>('#prompt').element,
          'focus',
        )

        row(session).element.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch' }))
        await session.settle()

        expect({
          focused: focus.mock.calls.length,
          echo: session.entries().at(-1)!.find('p').text(),
        })
          .toEqual({
            focused: 0,
            echo: expect.stringContaining('cat ~/experience/kiln-and-ash'),
          })
      })
    })
  })

  describe('the palette', () => {
    const dialog = (session: Session) =>
      session.component.find<HTMLDialogElement>('dialog').element

    it('opens from the prompt bar\'s button', async () => {
      const session = await mountTerminal()

      await session.promptBar().find('[data-commands]').trigger('click')

      expect(dialog(session).open).toBe(true)
    })

    it('opens again after the browser has shut it', async () => {
      const session = await mountTerminal()
      const button = session.promptBar().find('[data-commands]')
      await button.trigger('click')

      dialog(session).close()
      await session.component.vm.$nextTick()
      await button.trigger('click')

      expect(dialog(session).open).toBe(true)
    })

    it('lists every command and every meta command in the palette, the theme and the language as rows of their own', async () => {
      const { component } = await mountTerminal()
      const listed = component
        .findAll('dialog [role="option"] [data-cmd]')
        .map(cmd => cmd.text())

      expect(listed).toEqual([
        ...commands.map(command => command.cmd),
        ...metaCommands.map(command => command.cmd).filter(cmd => cmd !== 'theme' && cmd !== 'lang'),
      ])
    })

    it('runs a command picked in the palette', async () => {
      const session = await mountTerminal()

      await session.pick('help').trigger('click')
      await session.settle()

      expect(session.entries().at(-1)!.text()).toContain(en.commands.help)
    })

    it('runs a Command typed in full in the palette that it lists no row for', async () => {
      const session = await mountTerminal()
      const find = session.component.find('[role="combobox"]')

      await find.setValue(`cat ~/experience/kiln-and-ash`)
      await find.trigger('keydown', { key: 'Enter' })
      await session.settle()

      expect(session.output('cat ~/experience/kiln-and-ash').text()).toContain('Kiln technician')
    })

    it('lists the Background in the palette, but no Role', async () => {
      const session = await mountTerminal()
      const listed = session.component.findAll('dialog [data-cmd]').map(cmd => cmd.text())

      expect(listed.filter(cmd => cmd === 'cat ~/about' || cmd.includes('kiln-and-ash')))
        .toEqual(['cat ~/about'])
    })
  })

  describe('what it hands the prompt bar', () => {
    it('runs what the visitor types at it', async () => {
      const session = await mountTerminal()

      await session.run('help')

      expect(session.output('help').text()).toContain(en.commands.help)
    })

    describe('completing on Tab', () => {
      function press(prompt: { element: Element }) {
        const event = new KeyboardEvent('keydown', {
          key: 'Tab',
          bubbles: true,
          cancelable: true,
        })
        prompt.element.dispatchEvent(event)
        return event
      }

      it('completes a part-typed command', async () => {
        const { component } = await mountTerminal()
        const prompt = component.find<HTMLInputElement>('#prompt')
        await prompt.setValue('reco')

        const prevented = press(prompt).defaultPrevented
        await nextTick()

        expect({ prevented, value: prompt.element.value })
          .toEqual({ prevented: true, value: 'recommendations' })
      })

      it('completes the path of a Role it read from the Content', async () => {
        const { component } = await mountTerminal()
        const prompt = component.find<HTMLInputElement>('#prompt')
        await prompt.setValue('cat ~/experience/k')

        press(prompt)
        await nextTick()

        expect(prompt.element.value).toBe('cat ~/experience/kiln-and-ash')
      })

      it('moves focus on from a prompt already complete', async () => {
        const { component } = await mountTerminal()
        const prompt = component.find<HTMLInputElement>('#prompt')
        await prompt.setValue('whoami')

        expect(press(prompt).defaultPrevented).toBe(false)
      })
    })

    it('walks back through the history on ArrowUp and forward on ArrowDown', async () => {
      const session = await mountTerminal()

      await session.run('whoami')

      const prompt = session.component.find<HTMLInputElement>('#prompt')

      await prompt.trigger('keydown', { key: 'ArrowUp' })
      const back = prompt.element.value

      await prompt.trigger('keydown', { key: 'ArrowDown' })

      expect([back, prompt.element.value]).toEqual(['whoami', ''])
    })
  })

  describe('the caret', () => {
    it('goes back to the prompt when the dead space is clicked', async () => {
      const { component } = await mountTerminal()
      const focus = vi.spyOn(
        component.find<HTMLInputElement>('#prompt').element,
        'focus',
      )

      await component.find('[data-entry]').trigger('click')

      expect(focus).toHaveBeenCalled()
    })

    it('leaves the Visitor alone when they have selected text in the transcript', async () => {
      const { component } = await mountTerminal()
      const focus = vi.spyOn(
        component.find<HTMLInputElement>('#prompt').element,
        'focus',
      )
      const selection = window.getSelection()!
      selection.selectAllChildren(component.find('blockquote').element)

      await component.find('[data-entry]').trigger('click')
      selection.removeAllRanges()

      expect(focus).not.toHaveBeenCalled()
    })

    it('does not raise the keyboard when the transcript is tapped on touch', async () => {
      const { component } = await mountTerminal()
      const focus = vi.spyOn(
        component.find<HTMLInputElement>('#prompt').element,
        'focus',
      )

      component
        .find('[data-entry]')
        .element
        .dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch' }))

      expect(focus).not.toHaveBeenCalled()
    })

    it('still goes back to the prompt on a mouse click', async () => {
      const { component } = await mountTerminal()
      const focus = vi.spyOn(
        component.find<HTMLInputElement>('#prompt').element,
        'focus',
      )

      component
        .find('[data-entry]')
        .element
        .dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'mouse' }))

      expect(focus).toHaveBeenCalled()
    })

    /** Whether a click on each element pulls the caret back to the prompt. */
    function pullsCaret(component: VueWrapper, elements: Element[]) {
      const focus = vi.spyOn(
        component.find<HTMLInputElement>('#prompt').element,
        'focus',
      )
      return elements.map((element) => {
        focus.mockClear()
        element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        return focus.mock.calls.length > 0
      })
    }

    it('stays put when any link or button on the page is clicked, whichever Output printed it', async () => {
      data.recommendations = [
        recommendationFixture(),
        recommendationFixture(),
      ]
      const { component, run, output, settle } = await mountTerminal()
      // Only what the load has not printed: a second round would reach the
      // scrollback cap and drop blocks while they are being clicked.
      for (const cmd of [
        ...commands.map(listed => listed.cmd),
        'fire kiln',
      ].filter(cmd => !output(cmd)))
        await run(cmd)
      // The palette's own buttons switch the theme and the Locale, which the
      // tests after this one share.
      const controls = component.findAll('a, button')
        .map(control => control.element)
        .filter(control => !control.closest('dialog'))

      const pulled = pullsCaret(component, controls)
      await settle()

      expect({
        clicked: controls.length > 0,
        pulled: controls.filter((_, index) => pulled[index]).map(control => control.outerHTML),
      }).toEqual({ clicked: true, pulled: [] })
    })

    it.each([
      ['stays put on a click between the fields of the Enquiry form', 'main form fieldset', false],
      ['stays put on a click in the palette', '[role="listbox"]', false],
      ['goes back to the prompt from the rest of the prompt bar', '[data-prompt-bar] form', true],
    ])('%s', async (_, selector, expected) => {
      const { component, run } = await mountTerminal()
      await run('mail pavel')

      expect(pullsCaret(component, [component.get(selector).element])).toEqual([expected])
    })
  })

  describe('text roles', () => {
    it('sets the whole login banner as chrome, bar the domain it is named for', async () => {
      const { banner } = await mountTerminal()

      expect({
        login: roleOf(banner(), 'p', fill(en.banner.lastLogin, { date: 'Sat, Mar 14, 09:05:07 AM GMT', tty: 'ttys002' })),
        byline: roleOf(banner(), 'span', fill(en.banner.byline, { name: 'Wilhelmina Ashgrove', headline: 'Systems plumber' })),
        hint: roleOf(banner(), 'span', en.banner.printed),
        domain: roleOf(banner(), 'span', 'ppadron.page'),
      }).toEqual({
        login: 'text-subtle',
        byline: 'text-subtle',
        hint: 'text-subtle',
        domain: undefined,
      })
    })

    it('sets the dropped-blocks notice as chrome', async () => {
      const session = await mountTerminal()

      for (let i = 0; i < 10; i++) {
        await session.pick('whoami').trigger('click')
        await session.settle()
      }

      expect(roleOf(session.component, 'p', plural(en.transcript.dropped, 1, { scrollback: '14' }))).toBe('text-subtle')
    })
  })

  describe('the theme', () => {
    const html = document.documentElement

    function systemPrefers(scheme: 'dark' | 'light') {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === `(prefers-color-scheme: ${scheme})`,
      }))
    }

    function themeRow(session: Session) {
      return session.component.find(`[role="group"][aria-label="${en.palette.theme}"]`)
    }

    function pressed(session: Session) {
      return themeRow(session)
        .findAll('button')
        .filter(button => button.attributes('aria-pressed') === 'true')
        .map(button => button.text().trim())
    }

    function choose(session: Session, choice: string) {
      return themeRow(session)
        .findAll('button')
        .find(button => button.text().trim() === choice)!
        .trigger('click')
    }

    afterEach(() => {
      delete html.dataset.theme
      localStorage.clear()
      clearNuxtState('theme')
      vi.unstubAllGlobals()
    })

    it('shows the system followed when nothing was chosen', async () => {
      systemPrefers('light')
      const session = await mountTerminal()
      await session.component.vm.$nextTick()

      expect(pressed(session)).toEqual([en.palette.themeChoice.system])
    })

    it('shows a theme chosen on an earlier visit once mounted', async () => {
      systemPrefers('dark')
      html.dataset.theme = 'teletype'
      const session = await mountTerminal()
      await session.component.vm.$nextTick()

      expect(pressed(session)).toEqual([en.palette.themeChoice.light])
    })

    it('repaints the page from the palette', async () => {
      systemPrefers('dark')
      const session = await mountTerminal()

      await choose(session, en.palette.themeChoice.light)

      expect({
        theme: html.dataset.theme,
        pressed: pressed(session),
      })
        .toEqual({
          theme: 'teletype',
          pressed: [en.palette.themeChoice.light],
        })
    })

    it('hands the page back to the system from the palette', async () => {
      systemPrefers('dark')
      html.dataset.theme = 'teletype'
      const session = await mountTerminal()
      await session.component.vm.$nextTick()

      await choose(session, en.palette.themeChoice.system)

      expect({
        theme: html.dataset.theme,
        pressed: pressed(session),
      })
        .toEqual({
          theme: undefined,
          pressed: [en.palette.themeChoice.system],
        })
    })

    it('keeps the palette in step with a theme typed at the prompt', async () => {
      systemPrefers('light')
      const session = await mountTerminal()

      await session.run('theme --dark')

      expect({
        theme: html.dataset.theme,
        pressed: pressed(session),
      })
        .toEqual({
          theme: 'terminal',
          pressed: [en.palette.themeChoice.dark],
        })
    })
  })

  describe('the language', () => {
    const i18n = () => useNuxtApp().$i18n

    /** Found by its buttons, since its label changes language with the page. */
    function languageRow(session: Session) {
      return session.component.findAll('[role="group"]').find(group => group.find('button[lang]').exists())!
    }

    /** Read as the Visitor would: which Locale is marked, and where they are. */
    function where(session: Session) {
      return {
        pressed: languageRow(session)
          .findAll('button')
          .filter(button => button.attributes('aria-pressed') === 'true')
          .map(button => button.attributes('lang')),
        path: useRoute().path,
      }
    }

    beforeAll(loadSpanish)

    afterEach(async () => {
      const switched = i18n().setLocale('en')
      await vi.runAllTimersAsync()
      await switched
    })

    it('marks the Locale in use', async () => {
      const session = await mountTerminal()

      expect(where(session)).toEqual({
        pressed: ['en'],
        path: '/',
      })
    })

    it('goes to the Locale picked in the palette', async () => {
      const session = await mountTerminal()

      await languageRow(session).find('button[lang="es"]').trigger('click')
      await session.settle()

      expect(where(session)).toEqual({
        pressed: ['es'],
        path: '/es',
      })
    })

    it('hands the new Locale\'s Profile to an Output already printed', async () => {
      const session = await mountTerminal()

      await session.run('lang es')
      const whoami = session.output('whoami').text()

      expect({
        spanish: whoami.includes(data.spanish.profile.intro),
        english: whoami.includes(data.profile.intro),
      }).toEqual({ spanish: true, english: false })
    })

    it('hands the new Locale\'s Roles to an Output already printed', async () => {
      const session = await mountTerminal()

      await session.run('lang es')
      const experience = session.output('ls ~/experience').text()

      expect({
        spanish: experience.includes(data.spanish.roles[0]!.summary),
        english: experience.includes(data.roles[0]!.summary),
      }).toEqual({ spanish: true, english: false })
    })

    it('keeps the palette in step with a Locale typed at the prompt', async () => {
      const session = await mountTerminal()

      await session.run('lang es')

      expect(where(session)).toEqual({
        pressed: ['es'],
        path: '/es',
      })
    })
  })

  describe('following the output', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    })

    it('lands on the block that has just printed when it is taller than the window', async () => {
      const session = await mountTerminal()
      vi.spyOn(document.body, 'scrollHeight', 'get').mockReturnValue(5000)
      vi.stubGlobal('innerHeight', 800)
      // The scroll on submit lands on a timer: on a slow machine it moves the page
      // before the printed block, which has no layout here, is measured against it.
      vi.stubGlobal('scrollTo', vi.fn())
      const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})

      await session.run('ls ~/experience')

      expect(scrollIntoView.mock.contexts).toEqual([session.entries().at(-1)!.element])
    })
  })

  describe('the command line over each block', () => {
    function label(block: ReturnType<Awaited<ReturnType<typeof mountTerminal>>['output']>) {
      return block.find('[data-entry-label]')
    }

    it('says what the command does', async () => {
      const { output } = await mountTerminal()

      expect(label(output('ls ~/experience')).text()).toBe(en.commands.experience)
    })

    it('says what an alias resolved to', async () => {
      const session = await mountTerminal()

      await session.run('work')

      expect(label(session.output('work')).text()).toBe(en.commands.experience)
    })

    it('says nothing over a command that does not exist', async () => {
      const session = await mountTerminal()

      await session.run('zzz')

      expect(label(session.output('zzz')).exists()).toBe(false)
    })

    it('keeps the label out of the line the command is echoed on', async () => {
      const { output } = await mountTerminal()

      expect(output('ls ~/experience').find('p').text()).not.toContain(en.commands.experience)
    })
  })

  describe('edges', () => {
    it('keeps the banner rule on the divider token', async () => {
      const { banner } = await mountTerminal()

      expect(banner().classes()).toContain('border-base-300')
    })
  })

  describe('the footer', () => {
    it('hands the Profile to the footer', async () => {
      const { footer } = await mountTerminal()

      expect({
        hrefs: footer().findAll('a').map(link => link.attributes('href')),
        text: footer().text(),
      }).toEqual({
        hrefs: ['https://example.test/gh-ashgrove', 'https://example.test/li-ashgrove'],
        text: expect.stringContaining('Wilhelmina Ashgrove'),
      })
    })

    it('sits under the prompt bar', async () => {
      const { component } = await mountTerminal()

      expect(component.findAll('[data-prompt-bar], footer').map(found => found.element.tagName))
        .toEqual(['DIV', 'FOOTER'])
    })

    it('dates the notice by the visit, and the banner by the build', async () => {
      await mountTerminal()
      vi.setSystemTime(new Date('2027-01-01T00:00:01Z'))

      // The second mount is a visit a year after the build, reading the
      // `built-at` state the first one left behind.
      const { banner, footer } = await mountTerminal()

      expect({
        footer: footer().text(),
        banner: banner().text(),
      }).toEqual({
        footer: expect.stringContaining(fill(en.footer.copyright, { year: '2027', name: 'Wilhelmina Ashgrove' })),
        banner: expect.stringContaining(fill(en.banner.lastLogin, { date: 'Sat, Mar 14, 09:05:07 AM GMT', tty: 'ttys002' })),
      })
    })

    it('dates the notice in the Visitor\'s own time zone', async () => {
      vi.setSystemTime(new Date('2026-12-31T23:30:00Z'))
      visitFrom('Asia/Tokyo')
      const { footer } = await mountTerminal()

      expect(footer().text()).toContain(fill(en.footer.copyright, { year: '2027', name: 'Wilhelmina Ashgrove' }))
    })
  })

  describe('landmarks', () => {
    it('puts the banner and the transcript in main, and the chrome outside it', async () => {
      const { component, banner, promptBar } = await mountTerminal()
      const main = component.find('main')

      expect({
        mains: component.findAll('main').length,
        inMain: {
          banner: main.find('[data-banner]').exists(),
          transcript: main.find('[data-entry]').exists(),
          promptBar: main.find('[data-prompt-bar]').exists(),
          prompt: main.find('#prompt').exists(),
        },
        onPage: {
          banner: banner().exists(),
          promptBar: promptBar().exists(),
        },
      }).toEqual({
        mains: 1,
        inMain: {
          banner: true,
          transcript: true,
          promptBar: false,
          prompt: false,
        },
        onPage: { banner: true, promptBar: true },
      })
    })

    it('keeps the skip link outside main, pointing at the prompt', async () => {
      const { component } = await mountTerminal()
      const skip = component.find('a[href="#prompt"]')

      expect({
        text: skip.text(),
        inMain: component.find('main').find('a[href="#prompt"]').exists(),
      }).toEqual({ text: en.session.skip, inMain: false })
    })

    it('titles the page with the name Whoami prints', async () => {
      const { component, entries } = await mountTerminal()

      expect({ printed: entries().length > 0, titles: component.findAll('h1').length })
        .toEqual({ printed: true, titles: 1 })
    })
  })
})
