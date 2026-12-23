# Tests in `test/nuxt`

## Content, mounting and helpers

**`Terminal` takes no props, so its tests mock the Content module.** It reads
its Content from `contentFor` by design, which makes `app/utils/content.ts` the
only seam a wiring test can substitute at:

```ts
let data = dataFixture()
vi.mock('~/utils/content', () => ({
  contentFor: (code: string): Content => ({ code, ...data }),
}))
beforeEach(() => {
  data = dataFixture()
})
```

The substitute reads `data` only when `contentFor` is called, so the `beforeEach`
rebuilds it and a test changes it before it mounts. Typing the return as
`Content` makes a field added there a type error here. This is also the only way
to reach Content the real modules cannot express, such as `availability.open`
being false.

**Content fixtures come from `test/nuxt/content.ts`.** `profileFixture`,
`roleFixture` and `recommendationFixture` each build a whole record and take
overrides. A test that depends on a value passes it as an override, so the value
stays visible in that test.

The suite uses `mountSuspended` for anything that needs a component, and
`registerEndpoint` for the one server route the client reaches
(`useContactRoute()`). `mockNuxtImport`, `mockComponent`, `renderSuspended` and
Vitest browser mode are available from `@nuxt/test-utils` but are not in use —
reach for one when a test actually needs it, not for completeness.

**A composable with a mount hook is called in a host.** Outside a component
`onMounted` never runs and Vue warns. `hosted(() => useSession(slugs))`, in
`test/nuxt/hosted.ts`, mounts an empty component around the call and returns
what the composable returned. `useSession()` needs it because it calls
`useTheme()`; its tests still never mount `Terminal`.

## What the environment does behind a test

**The head reaches the document a timer later.** Nuxt's head manager writes
`document.head` on a zero-delay `setTimeout` after each change, so a test that
reads it after `mountSuspended` waits one out first, and unmounts after, so
the next mount's tags are not mixed with its own. `headOnEachPage` in
`test/nuxt/app.test.ts` does both, at `/es` and then `/`.

**The `nuxt` environment shares global state between tests in a file.** A Nuxt
app is initialised once before the tests run, so anything mutated globally must
be reset afterwards. `vi.stubGlobal` needs a matching `vi.unstubAllGlobals`.

**Make storage refuse with `vi.stubGlobal('localStorage', …)`, not by spying on
`Storage.prototype`.** happy-dom's `localStorage` never calls through the
prototype, so the spy never fires, nothing throws, and a test of the refusal
passes with the `try/catch` it guards deleted. A spy on the instance does
reach it, but it is not restored cleanly and leaks into the tests after it.
Unstub first in the shared `afterEach`, as `use-theme.test.ts` does, or a
cleanup that clears storage calls the stub and throws.

**Stub the Visitor's time zone with `vi.stubEnv('TZ', …)`, not by spying on
`Intl`.** Node re-reads `TZ` whenever it changes, so the zone `Intl` resolves
to moves with it. A spy on `Intl.DateTimeFormat.prototype.resolvedOptions`
does not reach the component in the `nuxt` environment, and the test quietly
runs in the machine's own zone instead — green on a laptop in one zone, red in
CI in another. Unstub with `vi.unstubAllEnvs()`. `visitFrom`, in
`test/nuxt/visit-from.ts`, does this. The browser's language is never stubbed:
a date's language is the Session's Locale (ADR-0014).

**A Locale's Messages load by dynamic import, which no faked clock runs out.**
The first switch to Spanish in a file waits on that import, so
`vi.runAllTimersAsync()` returns before the switch lands and the test reads
English. Load them once with `beforeAll(loadSpanish)`, from
`test/nuxt/messages.ts`, as `use-session.test.ts` and `app.test.ts` do. A switch made
under fake timers with `setLocale` also waits on the navigation it starts:
start it, run the clock out, then await it.

**A component in two Locales is one `expect`.** `inEachLocale(read)`, in
`test/nuxt/messages.ts`, reads a mounted component in each Locale and returns
`{ en, es }`; `byLocale(make)` builds the expected side from each Locale's
Messages. Its own Messages are loaded for you.

**`mountSuspended` resolves with the component already mounted**, so anything
a component holds before `onMounted` is invisible to an assertion made after
it. To see it, mount a small probe component that copies the value out during
`setup()` — `test/nuxt/use-date-context.test.ts` does.

**A hydration mismatch is tested at the composable, and checked in a browser
for the page.** `use-date-context.test.ts` plays the build with
`renderToString` under UTC, in English and again in Spanish, re-stubs the
Visitor, hydrates the HTML with `createSSRApp`, and fails on any console message
mentioning `Hydration` — Vue's dev build reports each mismatch. Reading the browser before mount is
the mistake it catches (ADR-0009). Whether the whole page hydrates cleanly is
still checked against `.output`: open it in a Playwright context with a
`locale` and `timezoneId` unlike the build's, and watch the console. Vue's
production build logs `Hydration completed but contains mismatches.` when the
two differ, and nothing when they do not.
