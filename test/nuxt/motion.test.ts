import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, scrollBehavior } from '~/utils/motion'

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query === '(prefers-reduced-motion: reduce)' }))
}

describe('motion', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports reduced motion when the Visitor asks for it', () => {
    stubReducedMotion(true)

    expect(prefersReducedMotion()).toBe(true)
  })

  it('reports full motion when the Visitor has not asked for less', () => {
    stubReducedMotion(false)

    expect(prefersReducedMotion()).toBe(false)
  })

  it('jumps rather than scrolls under reduced motion', () => {
    stubReducedMotion(true)

    expect(scrollBehavior()).toBe('auto')
  })

  it('scrolls smoothly otherwise', () => {
    stubReducedMotion(false)

    expect(scrollBehavior()).toBe('smooth')
  })
})
