import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { $fetch, fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'
import { parse as parsePayload } from 'devalue'
import { Window } from 'happy-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import en from '~~/i18n/locales/en.json'
import es from '~~/i18n/locales/es.json'
import { roles } from '#data/en/experience'
import { profile } from '#data/en/profile'
import { roles as esRoles } from '#data/es/experience'
import { profile as esProfile } from '#data/es/profile'
import { recommendations } from '#data/recommendations'
import { themeScript } from '#shared/theme'

// test/nuxt mocks the Content module and cannot build, so only here can the real
// Content, the build output and the served route be proved.

function parse(html: string) {
  const window = new Window({
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
    },
  })

  window.document.write(html)

  return window.document
}

// Found by the command it echoes: the `data-entry` ids follow TOUR's order, which can change.
function entryIn(page: ReturnType<typeof parse>, cmd: string) {
  return [
    ...page.querySelectorAll('[data-entry]'),
  ].find(block =>
    block.querySelector('p')?.textContent?.endsWith(cmd),
  )
}

// Nuxt serialises the payload with its own reactive wrappers, which devalue has to be told to unwrap.
function builtAtOf(page: ReturnType<typeof parse>): number {
  const unwrap = (value: unknown) => value
  const payload = parsePayload(
    page.querySelector('#__NUXT_DATA__')!.textContent!,
    {
      Reactive: unwrap,
      ShallowReactive: unwrap,
      Ref: unwrap,
      ShallowRef: unwrap,
    },
  )
  return payload.state['$sbuilt-at']
}

// The build has no Visitor, so it prints in UTC.
function lastLoginIn(language: string, builtAt: number) {
  return new Intl.DateTimeFormat(language, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
    timeZone: 'UTC',
  }).format(builtAt)
}

await setup()

// The server context is cleared after each test, so a later `describe`'s `beforeAll` would find none.
let spanish: ReturnType<typeof parse>

beforeAll(async () => {
  spanish = parse(await $fetch<string>('/es'))
})

describe('home page', () => {
  let page: ReturnType<typeof parse>

  beforeAll(async () => {
    page = parse(await $fetch<string>('/'))
  })

  function entry(cmd: string) {
    return entryIn(page, cmd)
  }

  // With no attribute, `prefers-color-scheme` chooses for a Visitor who never picked a theme.
  it('leaves the theme to the stylesheet rather than naming one', () => {
    expect(page.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('ships the script that applies a saved theme inline in the head, before first paint', () => {
    const inline = [
      ...page.head.querySelectorAll('script:not([src])'),
    ]

    expect(inline.map(script => script.textContent)).toContain(themeScript)
  })

  // Scoped to a region: page-wide, these values also appear in the head and in other blocks.
  describe('server-rendered Content', () => {
    it('prints the availability from the Profile in the login banner', () => {
      expect(page.querySelector('[data-banner]')?.textContent).toContain(
        profile.availability.label,
      )
    })

    it('prints the Profile in the whoami block', () => {
      expect(entry('whoami')?.textContent).toContain(profile.headline)
    })

    it('prints the Roles in the experience block, their years in English', () => {
      const { from, to } = roles[0]!

      expect(entry('ls ~/experience')?.textContent).toContain(
        `${from.slice(0, 4)} — ${to?.slice(0, 4) ?? en.period.now}`,
      )
    })

    // The quote's last paragraph, so a render that keeps only the first still fails.
    it('prints the first Recommendation in full and lists the rest in the recommendations block', () => {
      const [lead, ...rest] = recommendations
      const text = entry('cat ~/recommendations')?.textContent ?? ''

      expect([
        lead!.quote.at(-1)!,
        ...rest.map(({ name }) => name),
      ]
        .filter(line => !text.includes(line))).toEqual([])
    })
  })

  // English and UTC are spelled out rather than imported, so a change to the fallback fails here.
  describe('prerendered dates', () => {
    let builtAt: number

    beforeAll(() => {
      builtAt = builtAtOf(page)
    })

    it('prints the banner for the build, in English and UTC', () => {
      expect(page.querySelector('[data-banner]')?.textContent).toContain(
        en.banner.lastLogin
          .replace('{date}', lastLoginIn('en', builtAt))
          .replace('{tty}', 'ttys002'),
      )
    })

    it('prints the build\'s year in the notice', () => {
      expect(page.querySelector('footer')?.textContent).toContain(
        en.footer.copyright
          .replace('{year}', String(new Date(builtAt).getUTCFullYear()))
          .replace('{name}', profile.name),
      )
    })
  })
})

describe('the Spanish page', () => {
  let page: ReturnType<typeof parse>

  beforeAll(() => {
    page = spanish
  })

  describe('server-rendered Content', () => {
    it('prints the Spanish availability in the login banner', () => {
      expect(page.querySelector('[data-banner]')?.textContent).toContain(
        esProfile.availability.label,
      )
    })

    it('prints the Spanish Profile in the whoami block', () => {
      expect(entryIn(page, 'whoami')?.textContent).toContain(esProfile.intro)
    })

    it('prints the Spanish Roles in the experience block', () => {
      expect(entryIn(page, 'ls ~/experience')?.textContent).toContain(esRoles[0]!.summary)
    })

    it('prints the Recommendations verbatim, as in every Locale', () => {
      expect(entryIn(page, 'cat ~/recommendations')?.textContent).toContain(
        recommendations[0]!.quote.at(-1)!,
      )
    })
  })

  it('prints the banner for the build in Spanish', () => {
    expect(page.querySelector('[data-banner]')?.textContent).toContain(
      es.banner.lastLogin
        .replace('{date}', lastLoginIn('es', builtAtOf(page)))
        .replace('{tty}', 'ttys002'),
    )
  })
})

// The server renders the error page at an address of its own, `/__nuxt_error`,
// so only here can the page print the wrong one.
describe('a missing address under /es', () => {
  it('prints the address asked for, in Spanish', async () => {
    const response = await fetch('/es/portfolio', {
      headers: { accept: 'text/html' },
    })
    const page = parse(await response.text())

    expect({
      status: response.status,
      lang: page.documentElement.lang,
      title: page.title,
      address: page.querySelector('[data-echo]')?.textContent,
      says: page.querySelector('h1')?.textContent?.trim(),
    }).toEqual({
      status: 404,
      lang: 'es',
      title: `404 — ${esProfile.name}`,
      address: 'cd /es/portfolio',
      says: `404: ${es.error.missing}`,
    })
  })
})

describe('the build', () => {
  it('prerenders each Locale\'s page to a static file, per ADR-0008', () => {
    const output = useTestContext().nuxt!.options.nitro.output!.dir!

    expect(['public/index.html', 'public/es/index.html'].filter(file => !existsSync(join(output, file))))
      .toEqual([])
  })
})

describe('the link preview', () => {
  it('serves every image the pages name, at the size they give', async () => {
    const pages = [
      parse(await $fetch<string>('/')),
      spanish,
    ]
    const contents = (page: ReturnType<typeof parse>, property: string) => [
      ...page.querySelectorAll(`meta[property="${property}"]`),
    ].map(meta => meta.getAttribute('content')!)
    const named = pages.flatMap((page) => {
      const widths = contents(page, 'og:image:width')
      const heights = contents(page, 'og:image:height')
      return contents(page, 'og:image').map((url, index) => {
        const { pathname } = new URL(url)
        return `${pathname} ${widths[index]}x${heights[index]}`
      })
    })

    const served = []
    for (const path of [
      '/og-en.png',
      '/og-square.png',
      '/og-es.png',
      '/og-square.png',
    ]) {
      const response = await fetch(path)
      const png = new DataView(await response.arrayBuffer())
      // A PNG's header holds its width at byte 16 and its height at byte 20.
      served.push(`${path} ${png.getUint32(16)}x${png.getUint32(20)}`)
    }

    expect(served).toEqual(named)
  })
})

describe('the security headers', () => {
  it('reach every prerendered page', async () => {
    const sent = async (path: string) => {
      const { headers } = await fetch(path)
      return [
        headers.get('content-security-policy'),
        headers.get('x-content-type-options'),
      ]
    }
    const expected = ['frame-ancestors \'self\'', 'nosniff']

    expect({ en: await sent('/'), es: await sent('/es') })
      .toEqual({ en: expected, es: expected })
  })
})

// The rejection path only: a valid Enquiry would send real mail once `.env` holds a credential.
describe('the contact route', () => {
  async function post(body: unknown) {
    return fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  it('refuses a body that is not an Enquiry', async () => {
    expect((await post({})).status).toBe(400)
  })
})
