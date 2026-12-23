# Verifying what the browser paints

No Vitest project can see layout, focus or colour: happy-dom computes no styles, and
`e2e` asserts markup. The suite asserts the **token** a component renders and
recomputes the **value** it resolves to; a real browser shows it reaches the element.

## Layout, scrolling and focus

**Done means you have run `pnpm look "<command>"` and read its screenshot.** It runs
one Command in Chromium and prints where its block landed (`blockTop`,
`blockHeight`, `atFoot`), where focus is and any console error. The header of
`scripts/look.mjs` shows the flags for a phone, the other theme, a Locale, key
presses, one element, or a paused animation. For anything it does not cover, extend
that script.

**`Executable doesn't exist` means Chromium is not installed**: run
`pnpm exec playwright-core install chromium-headless-shell`. `playwright-core` ships
none, and no committed test needs it.

## Colour

**Check a colour pair in `test/unit/theme-tokens.test.ts`**, which reads each theme's
tokens from `main.css` and gets the WCAG ratio from `test/unit/contrast.ts`. That
file matches the interface audit's measured ramp exactly, so use it for a new pair
rather than measuring by hand, including the 3:1 a control's boundary needs.

**Measure a painted colour against the server built into `.output`**, which is what
deploys. Two traps give a wrong ratio without an error:

- **Every pair reads about 1:1.** Chrome serialises a `color-mix()` of `oklch` as
  `color(srgb 0.8 0.79 0.78)`, channels in 0–1. Paint the computed value into a 1x1
  canvas and read the pixel back with `getImageData`, which is always 8-bit sRGB.
- **Every ratio reads too high.** `body` paints no background here, so it reports
  `rgba(0, 0, 0, 0)`. Walk up to the first ancestor whose `backgroundColor` is not
  transparent, and composite against that.

A run where every element fails, or every one passes by the same margin, is measuring
the harness rather than the page.
