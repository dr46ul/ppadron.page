# Tests in `test/nuxt`

## Mounting and Content

**Output components are mounted with props and never touch the session.** They
print what they are handed and report through emits
(`docs/adr/0007-output-components-are-pure.md`). Only `Terminal` hands them Content
and calls `useSession()`, so its tests are the wiring tests.

**`Terminal` takes no props, so its tests mock `contentFor`**, the only seam they
can substitute at. `terminal.test.ts` has the `vi.mock`: it reads `data` when
`contentFor` is called, and a `beforeEach` rebuilds `data`, so a test changes it
before it mounts. This also reaches Content the real modules cannot express.

**Content fixtures come from `test/nuxt/content.ts`.** Each builds a whole record
and takes overrides. A test that depends on a value passes it as an override, so
the value stays visible in that test.

**A composable with a mount hook is called in `hosted(…)`**, from
`test/nuxt/hosted.ts`. Outside a component `onMounted` never runs. `useTheme()` has
one, so `useSettings()` needs it too. `useSession()` has none: its tests call it
directly and hand it a record in place of the settings and the scrolling.

**`mountSuspended` resolves with the component already mounted.** To see what it
held before `onMounted`, mount a probe that copies the value out during `setup()`,
as `use-date-context.test.ts` does.

## Locales and Messages

**A component in two Locales is one `expect`.** `inEachLocale(read)`, in
`test/nuxt/messages.ts`, loads the Messages, reads a mounted component in each
Locale and returns `{ en, es }`. `byLocale(make)` builds the expected side.

**A switch to Spanish needs `beforeAll(loadSpanish)`**, from the same file. Messages
load by dynamic import, which no faked clock runs out, so without it
`vi.runAllTimersAsync()` returns early and the test reads English. A `setLocale`
under fake timers also waits on the navigation it starts: start it, run the clock
out, then await it.

## State the environment hides or shares

**One Nuxt app serves the whole file**, so undo every global change: each
`vi.stubGlobal` has a matching `vi.unstubAllGlobals`.

**The head reaches the document a timer later.** Wait out a zero-delay `setTimeout`
after `mountSuspended`, and unmount after, or the next mount's tags mix with these.
`headOnEachPage` in `test/nuxt/app.test.ts` does both.

**Make storage refuse with `vi.stubGlobal('localStorage', …)`.** happy-dom never
calls through `Storage.prototype`, so a spy there never fires and the test passes
with the `try/catch` it guards deleted; a spy on the instance leaks into later
tests. Unstub first in the shared `afterEach`, or a cleanup that clears storage
calls the stub and throws.

**Move the Visitor's time zone with `visitFrom(zone)`**, in
`test/nuxt/visit-from.ts`, and undo it with `vi.unstubAllEnvs()`. A spy on `Intl`
does not reach the component, and the test quietly runs in the machine's own zone.
A date's language is the Session's Locale (ADR-0014), so the browser's language is
never stubbed.

## Hydration

**A mismatch is tested at the composable.** `use-date-context.test.ts` renders the
build's HTML under UTC, re-stubs the Visitor, hydrates it with `createSSRApp`, and
fails on any console message mentioning `Hydration`. The mistake it catches is
reading the browser before mount (ADR-0009).

**The whole page is checked by hand against `.output`.** Open it in a Playwright
context whose `locale` and `timezoneId` differ from the build's and watch the
console: a mismatch logs `Hydration completed but contains mismatches.`, a clean
page nothing.
