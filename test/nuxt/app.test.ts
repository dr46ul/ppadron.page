import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { profile } from '#data/en/profile'
import { profile as esProfile } from '#data/es/profile'
import App from '~/app.vue'
import ErrorPage from '~/error.vue'
import { byLocale, en, es, loadSpanish } from './messages'

// The error page can render when the i18n plugin itself failed, so one test
// switches the translator off and the others leave it working.
const translator = vi.hoisted(() => ({ available: true }))

mockNuxtImport('useI18n', original => (...args: unknown[]) => {
  if (!translator.available)
    throw new Error('i18n is not installed')
  return original(...args)
})

// Spanish first, so the document is left on English for the rest of the file.
async function headOnEachPage<T>(read: () => T): Promise<Record<'en' | 'es', T>> {
  async function readAt(route: string) {
    const component = await mountSuspended(App, { route })
    await new Promise(resolve => setTimeout(resolve))
    const value = read()
    component.unmount()
    return value
  }

  const spanish = await readAt('/es')
  return { en: await readAt('/'), es: spanish }
}

const pageUrl = { en: 'https://ppadron.page', es: 'https://ppadron.page/es' }

function attribute(selector: string, name: string) {
  return document.head.querySelector(selector)?.getAttribute(name)
}

describe('the app shell\'s head', () => {
  beforeAll(loadSpanish)

  it('sets html lang to the Locale', async () => {
    expect(await headOnEachPage(() => document.documentElement.getAttribute('lang')))
      .toEqual({ en: 'en', es: 'es' })
  })

  it('titles and describes each page from its Messages, og tags included', async () => {
    expect(await headOnEachPage(() => ({
      title: document.title,
      description: attribute('meta[name="description"]', 'content'),
      ogTitle: attribute('meta[property="og:title"]', 'content'),
      ogDescription: attribute('meta[property="og:description"]', 'content'),
    })))
      .toEqual(byLocale(({ head: { title, description } }) => ({
        title,
        description,
        ogTitle: title,
        ogDescription: description,
      })))
  })

  // The module only computes these; the shell has to hand them to the head, and the base URL is ours to configure.
  it('names each page\'s own URL and every Locale\'s alternate', async () => {
    const alternates = [
      { hreflang: 'x-default', href: pageUrl.en },
      { hreflang: 'en', href: pageUrl.en },
      { hreflang: 'es', href: pageUrl.es },
    ]

    expect(await headOnEachPage(() => ({
      canonical: attribute('link[rel="canonical"]', 'href'),
      ogUrl: attribute('meta[property="og:url"]', 'content'),
      ogLocale: attribute('meta[property="og:locale"]', 'content'),
      alternates: [
        ...document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
      ].map(link => ({
        hreflang: link.getAttribute('hreflang'),
        href: link.getAttribute('href'),
      })),
    })))
      .toEqual({
        en: {
          canonical: pageUrl.en,
          ogUrl: pageUrl.en,
          ogLocale: 'en',
          alternates,
        },
        es: {
          canonical: pageUrl.es,
          ogUrl: pageUrl.es,
          ogLocale: 'es',
          alternates,
        },
      })
  })
})

describe('switching language', () => {
  const i18n = () => useNuxtApp().$i18n

  beforeAll(loadSpanish)

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(async () => {
    const switched = i18n().setLocale('en')
    await vi.runAllTimersAsync()
    await switched
    vi.useRealTimers()
  })

  /** The whole app at `/`, so the switch crosses the page the router renders. */
  async function mountSession() {
    const component = await mountSuspended(App, { route: '/' })
    const prompt = () => component.get<HTMLInputElement>('#prompt')

    return {
      component,
      prompt,
      echoed: () => component.findAll('[data-entry]').map(entry => entry.find('p').text().replace(/^\$\s*/, '')),
      async run(cmd: string) {
        await prompt().setValue(cmd)
        await prompt().element.form!.requestSubmit()
        await vi.runAllTimersAsync()
        await component.vm.$nextTick()
      },
    }
  }

  it('keeps the Transcript, with each echoed Command where it was', async () => {
    const session = await mountSession()
    await session.run('help')
    const before = session.echoed()

    await session.run('lang es')

    expect({
      path: useRoute().path,
      echoed: session.echoed(),
    })
      .toEqual({ path: '/es', echoed: before })
  })

  it('reprints an echoed Output in the new Locale', async () => {
    const session = await mountSession()
    await session.run('help')

    await session.run('lang es')

    expect(session.component.findAll('[data-entry]').at(-1)!.text()).toContain(es.commands.help)
  })

  it('keeps the prompt history', async () => {
    const session = await mountSession()
    await session.run('help')
    await session.run('lang es')

    const recalled = []
    for (let step = 0; step < 2; step++) {
      await session.prompt().trigger('keydown', { key: 'ArrowUp' })
      recalled.push(session.prompt().element.value)
    }

    expect(recalled).toEqual(['lang es', 'help'])
  })

  it('keeps the Enquiry draft', async () => {
    const session = await mountSession()
    await session.component.get('[name="name"]').setValue('Dagny Vole')

    await session.run('lang es')

    expect(session.component.get<HTMLInputElement>('[name="name"]').element.value).toBe('Dagny Vole')
  })
})

describe('errorPage', () => {
  afterEach(() => {
    translator.available = true
  })

  /** The page as Nuxt mounts it, with the address asked for on the error. */
  async function mountError(url: string, status = 404) {
    const component = await mountSuspended(ErrorPage, {
      props: {
        error: Object.assign(createError({ status }), { url }),
      },
    })
    await new Promise(resolve => setTimeout(resolve))
    return component
  }

  it('echoes the address asked for as a Command, without its query', async () => {
    const component = await mountError('/caf%C3%A9?from=mail')

    expect(component.get('[data-echo]').text()).toBe('cd /café')
  })

  it('echoes a malformed address as it was typed', async () => {
    const component = await mountError('/%FF')

    expect(component.get('[data-echo]').text()).toBe('cd /%FF')
  })

  it('says a missing page is missing, and owns up to anything else, in the address\'s Locale', async () => {
    const said = []
    for (const [url, status] of [
      ['/portfolio', 404],
      ['/portfolio', 500],
      ['/es/portfolio', 404],
      ['/es', 500],
    ] as const)
      said.push((await mountError(url, status)).get('h1').text())

    expect(said).toEqual([
      `404: ${en.error.missing}`,
      `500: ${en.error.broken}`,
      `404: ${es.error.missing}`,
      `500: ${es.error.broken}`,
    ])
  })

  function homeLink(component: Awaited<ReturnType<typeof mountError>>) {
    const link = component.get('a')
    return {
      href: link.attributes('href'),
      text: link.text(),
    }
  }

  it('offers the way home as the next Command, to the page of the address\'s Locale', async () => {
    const links = []
    for (const url of ['/portfolio', '/es/portfolio', '/essays'])
      links.push(homeLink(await mountError(url)))

    expect(links).toEqual([
      { href: '/', text: `cd ~ # ${en.error.home}` },
      { href: '/es', text: `cd ~ # ${es.error.home}` },
      { href: '/', text: `cd ~ # ${en.error.home}` },
    ])
  })

  // A client-side navigation would keep the Visitor in the app that just broke.
  it('goes home by loading the page afresh', async () => {
    const component = await mountError('/portfolio')
    let intercepted: boolean | undefined
    component.element.addEventListener('click', (event: Event) => {
      intercepted = event.defaultPrevented
      event.preventDefault()
    })

    await component.get('a').trigger('click')

    expect(intercepted).toBe(false)
  })

  it('names the document\'s language and titles it with the status', async () => {
    const heads = []
    for (const url of ['/es/portfolio', '/portfolio']) {
      const component = await mountError(url)
      heads.push({ lang: document.documentElement.lang, title: document.title })
      component.unmount()
    }

    expect(heads).toEqual([
      { lang: 'es', title: `404 — ${esProfile.name}` },
      { lang: 'en', title: `404 — ${profile.name}` },
    ])
  })

  it('says whose site it is in the banner', async () => {
    const component = await mountError('/portfolio')

    expect(component.get('[data-banner]').text()).toBe(`ppadron.page — ${profile.name}, ${profile.headline}`)
  })

  it('prints English when the translator is unavailable, and still goes home to the address\'s Locale', async () => {
    translator.available = false
    const component = await mountError('/es/portfolio')

    expect({
      lang: document.documentElement.lang,
      says: component.get('h1').text(),
      home: homeLink(component),
    }).toEqual({
      lang: 'en',
      says: `404: ${en.error.missing}`,
      home: { href: '/es', text: `cd ~ # ${en.error.home}` },
    })
  })
})
