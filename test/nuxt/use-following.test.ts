import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFollowing } from '~/composables/useFollowing'

/** A page 5000px tall seen through an 800px window, so its foot is reached at 4200. */
const PAGE = 5000
const WINDOW = 800

describe('useFollowing', () => {
  const scrollTo = vi.fn()

  beforeEach(() => {
    vi.spyOn(document.body, 'scrollHeight', 'get').mockReturnValue(PAGE)
    vi.stubGlobal('innerHeight', WINDOW)
    vi.stubGlobal('scrollTo', scrollTo)
  })

  afterEach(() => {
    scrollTo.mockReset()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function prefersReducedMotion(reduce: boolean) {
    vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
  }

  /** A block starting `top` pixels down the page. */
  function blockAt(top: number) {
    const block = document.createElement('div')
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ y: top, height: PAGE - top }))
    const scrollIntoView = vi.spyOn(block, 'scrollIntoView').mockImplementation(() => {})
    return { block, scrollIntoView }
  }

  /** Where the page went when the block starting at `top` had printed. */
  async function printBlockAt(top: number) {
    const { block, scrollIntoView } = blockAt(top)
    const following = useFollowing()
    following.hold(7, block)

    await following.toPrinted(7)

    return { toBlock: scrollIntoView.mock.calls, toPage: scrollTo.mock.calls }
  }

  it('lands on the top of a block taller than the window, so it reads from its start', async () => {
    expect(await printBlockAt(1000)).toEqual({
      toBlock: [
        [
          { block: 'start', behavior: 'smooth' },
        ],
      ],
      toPage: [],
    })
  })

  it('follows a block that fits to the foot of the page', async () => {
    expect(await printBlockAt(4500)).toEqual({
      toBlock: [],
      toPage: [
        [
          { top: PAGE, behavior: 'smooth' },
        ],
      ],
    })
  })

  it('measures a block from the top of the page, however far down the window is', async () => {
    vi.stubGlobal('scrollY', 4000)

    // 500px below the top of the window is 4500px down the page, where it fits.
    expect(await printBlockAt(500)).toEqual({
      toBlock: [],
      toPage: [
        [
          { top: PAGE, behavior: 'smooth' },
        ],
      ],
    })
  })

  it('goes to the foot of the page for a block no longer on it', async () => {
    const { block, scrollIntoView } = blockAt(1000)
    const following = useFollowing()
    following.hold(7, block)
    following.hold(7, null)

    await following.toPrinted(7)

    expect({ toBlock: scrollIntoView.mock.calls, toPage: scrollTo.mock.calls }).toEqual({
      toBlock: [],
      toPage: [
        [
          { top: PAGE, behavior: 'smooth' },
        ],
      ],
    })
  })

  it.each(['toTop', 'toFoot', 'toPrinted'] as const)('waits for the Transcript to render before moving with %s', async (move) => {
    const landed = useFollowing()[move](7)
    const before = scrollTo.mock.calls.length
    await landed

    expect([before, scrollTo.mock.calls.length]).toEqual([0, 1])
  })

  it('jumps rather than glides when the Visitor asked for less motion', async () => {
    prefersReducedMotion(true)

    const { toBlock } = await printBlockAt(1000)
    await useFollowing().toFoot()

    expect({ toBlock, toFoot: scrollTo.mock.calls }).toEqual({
      toBlock: [
        [
          { block: 'start', behavior: 'auto' },
        ],
      ],
      toFoot: [
        [
          { top: PAGE, behavior: 'auto' },
        ],
      ],
    })
  })

  it('jumps back to the top even when motion is welcome', async () => {
    prefersReducedMotion(false)

    await useFollowing().toTop()

    expect(scrollTo.mock.calls).toEqual([
      [
        { top: 0, behavior: 'auto' },
      ],
    ])
  })
})
