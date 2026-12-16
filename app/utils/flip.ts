import { prefersReducedMotion } from './motion'

/**
 * Animates each landmark from where it was before `change` to where it is after
 * (FLIP). Keyed, so an element Vue replaced pairs with its replacement; only
 * `transform`, so nothing below a landmark is laid out again while it moves.
 *
 * @example await flip(() => new Map([['title', title.value!]]), () => nextTick())
 */
export async function flip(
  landmarks: () => Map<string, Element>,
  change: () => Promise<void>,
): Promise<void> {
  if (prefersReducedMotion())
    return change()

  const before = new Map(
    [
      ...landmarks(),
    ].map(([key, element]) => [
      key,
      element.getBoundingClientRect(),
    ]),
  )

  await change()

  for (const [key, element] of landmarks()) {
    const from = before.get(key)
    if (!from)
      continue
    const to = element.getBoundingClientRect()
    element.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.height / to.height})` },
      { transform: 'none' },
    ], {
      // Moving across the screen rather than entering it, so in-out; under
      // 300ms, as it answers a click.
      duration: 250,
      easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
    })
  }
}
