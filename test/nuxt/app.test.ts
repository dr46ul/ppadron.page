import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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

/**
 * The head the app shell hands to the document, read with the whole app at
 * each Locale's page in turn. The head is written to the document on a
 * zero-delay timer after each change, so each read waits one out. The Spanish
 * page is read first, so the file is left on the English one.
 */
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

function attribute(selector: string, name: string) {
  return document.head.querySelector(selector)?.getAttribute(name)
}

describe('the app shell\'s head', () => {
  beforeAll(loadSpanish)

  it('sets html lang to the Locale', async () => {
    expect(await headOnEachPage(() => document.documentElement.getAttribute('lang')))
      .toEqual({ en: 'en', es: 'es' })
  })

  it('renders the document title from the Message', async () => {
    expect(await headOnEachPage(() => document.title))
      .toEqual(byLocale(locale => locale.head.title))
  })

  it('sets the description meta tag from the Message', async () => {
    expect(await headOnEachPage(() => attribute('meta[name="description"]', 'content')))
      .toEqual(byLocale(locale => locale.head.description))
  })

  it('names the canonical link after the page\'s URL on the site\'s base URL', async () => {
    expect(await headOnEachPage(() => attribute('link[rel="canonical"]', 'href')))
      .toEqual({ en: 'https://ppadron.page', es: 'https://ppadron.page/es' })
  })

  it('names the Locale in og:locale', async () => {
    expect(await headOnEachPage(() => attribute('meta[property="og:locale"]', 'content')))
      .toEqual({ en: 'en', es: 'es' })
  })

  it('repeats the title and description in the og tags', async () => {
    expect(await headOnEachPage(() => ({
      title: attribute('meta[property="og:title"]', 'content'),
      description: attribute('meta[property="og:description"]', 'content'),
    })))
      .toEqual(byLocale(locale => ({ title: locale.head.title, description: locale.head.description })))
  })

  it('names the page\'s own URL in og:url', async () => {
    expect(await headOnEachPage(() => attribute('meta[property="og:url"]', 'content')))
      .toEqual({ en: 'https://ppadron.page', es: 'https://ppadron.page/es' })
  })

  /** Each Locale's page names every Locale's URL, so each is indexed under its own. */
  it('lists every Locale among the hreflang alternates, English as the default', async () => {
    const alternates = [
      { hreflang: 'x-default', href: 'https://ppadron.page' },
      { hreflang: 'en', href: 'https://ppadron.page' },
      { hreflang: 'es', href: 'https://ppadron.page/es' },
    ]

    expect(await headOnEachPage(() => [
      ...document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
    ]
      .map(link => ({
        hreflang: link.getAttribute('hreflang'),
        href: link.getAttribute('href'),
      }))))
      .toEqual({ en: alternates, es: alternates })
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

  async function mountNotFound() {
    return mountSuspended(ErrorPage, {
      props: {
        error: createError({
          status: 404,
          statusText: 'Not Found',
          message: 'Not Found',
        }),
      },
    })
  }

  it('renders the error status code', async () => {
    const component = await mountNotFound()

    expect(component.get('h1').text()).toBe('404')
  })

  it('links back home', async () => {
    const component = await mountNotFound()

    expect(component.get('a').attributes('href')).toBe('/')
  })

  it('labels the home link from Messages', async () => {
    const component = await mountNotFound()

    expect(component.get('a').text()).toBe(en.error.home)
  })

  it('labels the home link in English when the translator is unavailable', async () => {
    translator.available = false
    const component = await mountNotFound()

    expect(component.get('a').text()).toBe('Go back home')
  })
})
