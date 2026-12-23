import type { Profile } from '#data/profile'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { profileFixture } from '~~/test/nuxt/content'
import { byLocale, en, fill, inEachLocale } from '~~/test/nuxt/messages'
import { roleOf } from '~~/test/nuxt/text-role'
import Banner from '~/components/session/Banner.vue'

const login = { lastLogin: 'the night of the long firing', transcriptEmpty: false }

/** The banner over a Session, as Terminal prints it. */
function mountOverSession(profile: Partial<Profile> = {}, session: Partial<typeof login> = {}) {
  return mountSuspended(Banner, {
    props: {
      profile: profileFixture(profile),
      session: {
        ...login,
        ...session,
      },
    },
  })
}

/** The banner with no Session under it, as the error page prints it. */
function mountAlone() {
  return mountSuspended(Banner, {
    props: {
      profile: profileFixture(),
    },
  })
}

/** An element's text as it is read, with the line breaks of the markup folded. */
function textOf(element: Element) {
  return element.textContent!.replace(/\s+/g, ' ').trim()
}

describe('session banner', () => {
  it('says whose site it is and nothing more when no Session is under it', async () => {
    expect(textOf((await mountAlone()).element))
      .toBe('ppadron.page — Wilhelmina Ashgrove, Systems plumber')
  })

  // The error page prints it when the translator may be what failed.
  it('needs no translator when no Session is under it', async () => {
    const component = await mountSuspended(Banner, {
      props: {
        profile: profileFixture(),
      },
      global: {
        mocks: {
          $t: () => {
            throw new Error('i18n is not installed')
          },
        },
      },
    })

    expect(component.text()).toContain('Wilhelmina Ashgrove')
  })

  it('follows the Profile it is handed, which changes with the Locale', async () => {
    const component = await mountAlone()

    await component.setProps({
      profile: profileFixture({ headline: 'Fontanera de sistemas' }),
    })

    expect(textOf(component.element))
      .toBe('ppadron.page — Wilhelmina Ashgrove, Fontanera de sistemas')
  })

  it('prints the last login, whose site it is, and what is below, in that order and in each Locale', async () => {
    const component = await mountOverSession()

    expect(await inEachLocale(() => component.findAll('p').map(line => textOf(line.element))))
      .toEqual(byLocale(messages => [
        fill(messages.banner.lastLogin, { date: 'the night of the long firing', tty: 'ttys002' }),
        'ppadron.page — Wilhelmina Ashgrove, Systems plumber',
        `Free from the equinox · ${messages.banner.printed}`,
      ]))
  })

  it('asks for a Command when the Transcript is empty', async () => {
    const component = await mountOverSession({}, { transcriptEmpty: true })

    expect(textOf(component.findAll('p').at(-1)!.element))
      .toBe(`Free from the equinox · ${en.banner.empty}`)
  })

  it('accents the availability only while Pavel is open to work, and words it as the Profile does', async () => {
    const availabilities = []
    for (const availability of [
      { open: true, label: 'Free from the equinox' },
      { open: false, label: 'Booked till spring' },
    ]) {
      const shown = (await mountOverSession({ availability })).get('[data-availability]')
      availabilities.push({
        text: shown.text(),
        colours: ['text-accent', 'text-subtle'].filter(name => shown.classes().includes(name)),
      })
    }

    expect(availabilities).toEqual([
      {
        text: 'Free from the equinox',
        colours: ['text-accent'],
      },
      {
        text: 'Booked till spring',
        colours: ['text-subtle'],
      },
    ])
  })

  it('opens with the site\'s mark, which screen readers skip since the name follows', async () => {
    const first = (await mountAlone()).element.firstElementChild

    expect({
      tag: first?.tagName.toLowerCase(),
      hidden: first?.getAttribute('aria-hidden'),
    }).toEqual({ tag: 'svg', hidden: 'true' })
  })

  it('is set as chrome, bar the domain it is named for', async () => {
    const component = await mountOverSession()

    expect({
      login: roleOf(component, 'p', 'the night of the long firing'),
      byline: roleOf(component, 'span', 'Wilhelmina Ashgrove'),
      hint: roleOf(component, 'span', en.banner.printed),
      domain: roleOf(component, 'span', 'ppadron.page'),
    }).toEqual({
      login: 'text-subtle',
      byline: 'text-subtle',
      hint: 'text-subtle',
      domain: undefined,
    })
  })

  it('keeps its rule on the divider token', async () => {
    expect((await mountAlone()).classes()).toContain('border-base-300')
  })
})
