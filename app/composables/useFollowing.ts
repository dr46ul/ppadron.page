export type Following = Pick<ReturnType<typeof useFollowing>, 'toTop' | 'toFoot' | 'toPrinted'>

/**
 * Keeps the window on what the Transcript has just printed. Each move waits for
 * the render, so a caller asks for it as soon as it has changed the Transcript.
 */
export function useFollowing() {
  const blocks = new Map<number, Element>()

  /** Takes what a template ref is handed: the element, or null once it is gone. */
  function hold(id: number, block: unknown) {
    if (block instanceof Element)
      blocks.set(id, block)
    else
      blocks.delete(id)
  }

  /** Only `clear` and `reset` come here, and a reset is not an animation. */
  async function toTop() {
    await nextTick()
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  /**
   * The print cascade animates opacity and transform only, so a block occupies
   * its full height the moment it renders: one scroll lands correctly and there
   * is nothing to chase.
   */
  async function toFoot() {
    await nextTick()
    scrollToFoot()
  }

  /**
   * To the foot of the page, unless the block is taller than the window: the
   * foot would leave the Visitor at its end, and they would have to scroll back
   * up to find where it starts.
   */
  async function toPrinted(id: number) {
    await nextTick()

    const block = blocks.get(id)
    const foot = document.body.scrollHeight - window.innerHeight
    if (block && window.scrollY + block.getBoundingClientRect().top < foot) {
      block.scrollIntoView({
        block: 'start',
        behavior: scrollBehavior(),
      })
      return
    }
    scrollToFoot()
  }

  return {
    hold,
    toTop,
    toFoot,
    toPrinted,
  }
}

function scrollToFoot() {
  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: scrollBehavior(),
  })
}
