/**
 * Whether the Visitor asked for less motion. Every animation and scroll the
 * script starts reads this one answer, so none of them moves when another
 * would not.
 */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** How a scroll the script starts travels: a jump under reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion()
    ? 'auto'
    : 'smooth'
}
