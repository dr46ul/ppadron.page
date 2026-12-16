import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// `defineNuxtConfig` is a global Nuxt's own loader provides, and the config is
// a plain object behind it, so the identity function reads it outside Nuxt.
vi.hoisted(() => vi.stubGlobal('defineNuxtConfig', (config: unknown) => config))

const { default: config } = await import('../../nuxt.config')

/** Every icon the head links, as the config hands it to every page. */
function icons() {
  return (config.app?.head?.link ?? [])
    .flatMap(link => link && 'rel' in link && 'href' in link && (link.rel === 'icon' || link.rel === 'apple-touch-icon')
      ? [
          { rel: link.rel, href: link.href },
        ]
      : [])
}

describe('the icons', () => {
  it('links the favicon, its vector and the Apple touch icon in the head', () => {
    expect(icons()).toEqual([
      { rel: 'icon', href: '/favicon.ico' },
      { rel: 'icon', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ])
  })

  it('ships every icon the head links in the public directory', () => {
    expect(icons().filter(({ href }) => !existsSync(join('public', href ?? ''))))
      .toEqual([])
  })
})
