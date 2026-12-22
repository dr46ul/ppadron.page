# Testing

How tests are organised in this repo, and where a new one goes.

## The three projects

`vitest.config.ts` defines three Vitest projects. The directory a file sits in
decides which environment it runs in, so **put the file in the right directory
and there is nothing else to configure**.

| Directory   | Project | Environment                  | For                                                     |
| ----------- | ------- | ---------------------------- | ------------------------------------------------------- |
| `test/unit` | `unit`  | `node`                       | Plain functions. No DOM, no Nuxt, no auto-imports.      |
| `test/nuxt` | `nuxt`  | `nuxt` (happy-dom)           | Components and composables needing the Nuxt runtime.    |
| `test/e2e`  | `e2e`   | `node` + a real built server | Only what only the server render can prove — see below. |

Run one at a time with `pnpm test:unit`, `pnpm test:nuxt`, `pnpm test:e2e`
(watch mode), or the whole suite once with `pnpm test` — the only one of the
four that measures coverage (see "Reading the coverage report" below).

## Test-first

Every component, page, composable and util is built red → green → refactor:
write the test, run it and **watch it fail**, then write the code that turns it
green, then tidy. A test that passes on its first run has not proved anything;
break the code and confirm it goes red before moving on. Claude Code sessions
call the Skill tool with `tdd` before writing any test, and `codebase-design`
when reshaping a component's interface.

This applies to conversions and refactors too, not only greenfield code: the
first commit of a change is the test that describes the new behaviour.

## What covered means

`pnpm test` (and CI) enforces 100% lines, functions, statements and branches on
`app/*.vue`, `app/components/**`, `app/composables/**`, `app/plugins/**`,
`app/utils/**`, `server/utils/**` and `shared/**`.
A new uncovered branch fails the run: cover it (see "A `.vue` file's template
must name what it uses as a script binding" below).

**`server/api/**` is outside the allowlist on purpose, and that shapes how a
route is written.** A route handler only ever runs inside the built server the
`e2e` project starts as its own process, so v8 collects no coverage from it and
an included route file would report 0% and fail the gate. The rule that follows:
**a route handler holds no logic.** It reads the body, calls into
`server/utils/` or `shared/`, and maps a refusal to a status code; everything
it decides lives in a module there that a `test/unit` test imports directly.
`shared/` holds what the client applies too, such as the Enquiry schema,
and is imported explicitly as `#shared/<name>` rather than auto-imported.
`server/api/contact.post.ts` is the worked example.

**`app/pages/**` is outside it too, so a page holds no logic either.** Nuxt
compiles `definePageMeta(…)` to `false && {…}`, whose second half never runs, so
every page that calls it reports a branch no test can cover. A page names its
meta and renders one component; what it decides lives in that component.

What the e2e project adds for a route is the one thing only it can prove: that
the path is served at all. `ssr.test.ts` posts a body that is not an Enquiry and
expects a 400. It never posts a valid one — validation is refused before
delivery is reached, so nothing leaves, and a valid Enquiry would be delivered
for real the moment a credential exists in `.env`.

That threshold is the **floor**, not the definition. A subject is covered when every branch is
exercised **and** the edge cases a reviewer would ask about have a test:

- empty lists,
- optional fields absent,
- every state of a state machine,
- both ends of a range,
- the failure path.

Full coverage with none of these is a green gate over an untested component.

### Reading the coverage report

**Only a run that includes the `nuxt` project measures coverage.** A file no
test loaded is parsed for the report through the first project whose Vite
server can read it, and only `nuxt` has the Vue plugin. A run without it —
`--project unit`, `--project e2e` — prints
`Failed to parse …/Terminal.vue. Excluding it from coverage.` for every SFC and
drops them from the report, and whatever only the missing project's tests load
reports 0%. A `--project` run with `--coverage` therefore fails the gate over
files nobody broke. `pnpm test` runs all three projects, which is why it is the
gate. `pnpm vitest run --project unit --project nuxt --coverage` gives the same
numbers without the build, because `e2e` contributes nothing (above).

**In an agent shell the table leaves out every file at 100%.** Vitest asks
`std-env` whether an AI agent is running it (Claude Code is detected by
`CLAUDECODE`) and, if so, sets `skipFull` on the `text` reporter and appends a
`text-summary`. The totals and the gate are unaffected, and CI prints the whole
table, but a file missing from the table may be at 100% or may never have been
counted. `--coverage.skipFull=false` does not bring the rows back: Vitest sets
the option on the reporter, where the top-level flag does not reach. Read
`coverage/coverage-summary.json` instead: every counted file is a key, with its
lines, statements, functions and branches, and `total` is the gate's own
figure.

```sh
node -e "const s = require('./coverage/coverage-summary.json'); for (const [f, c] of Object.entries(s)) console.log(c.branches.pct, c.lines.pct, f)"
```

## Where a test goes

One file per subject, mirroring `app/`:

| Subject                                    | Test file                                 |
| ------------------------------------------ | ----------------------------------------- |
| `app/components/session/output/<Name>.vue` | `test/nuxt/session/output/<name>.test.ts` |
| `app/components/session/Terminal.vue`      | `test/nuxt/session/terminal.test.ts`      |
| `app/app.vue`, the app shell and its head  | `test/nuxt/app.test.ts`                   |
| `app/error.vue`, the error page            | `test/nuxt/app.test.ts`                   |
| `app/composables/useSession.ts`            | `test/nuxt/session/use-session.test.ts`   |
| `app/composables/useEnquiry.ts`            | `test/nuxt/session/use-enquiry.test.ts`   |
| `app/composables/useDateContext.ts`        | `test/nuxt/use-date-context.test.ts`      |
| `app/composables/useVisitedAt.ts`          | `test/nuxt/use-visited-at.test.ts`        |
| `app/utils/<name>.ts`                      | `test/unit/utils/<name>.test.ts`          |
| `app/utils/<name>.ts` that needs the DOM   | `test/nuxt/<name>.test.ts`                |
| `server/utils/<name>.ts`                   | `test/unit/server/<name>.test.ts`         |
| `shared/<name>.ts`                         | `test/unit/shared/<name>.test.ts`         |
| `app/data/*.ts`, the real Content          | `test/unit/content.test.ts`               |
| The icons `nuxt.config.ts` links           | `test/unit/icons.test.ts`                 |

Output components are pure: they print what they are handed as props and
report through emits, so their tests mount them with props and never touch the
session — see `docs/adr/0007-output-components-are-pure.md`. `Terminal` is the
only component that hands them Content and calls `useSession()`, so its tests are
the wiring tests.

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

### What belongs in the Content invariants test

Every other test is handed fixtures or reads a value back from `app/data/`, so
`test/unit/content.test.ts` is the only place a bad data edit can fail. It holds
rules that are true of any Content: no `[bracketed]` placeholder, Roles most
recent first, no shared `since` or slug, every slug a valid path segment. It
never asserts wording.

While Pavel still owes Content, the placeholder test is **meant** to be red, and
its failure message lists the fields left. That is what holds the branch back.

### What belongs in the SSR test

`test/e2e/ssr.test.ts` asserts **only what only the server render can prove**:
what the page carries before any JavaScript runs (the inline theme script and
no `data-theme`, so the stylesheet chooses), and that the real `app/data/`
Content reaches the HTML a Visitor is served.

What it does not assert, and where that lives instead:

- **The head the app shell sets** — `lang`, title, description, canonical,
  `og:*` and the hreflang alternates — is `test/nuxt/app.test.ts`'s. Every one
  of them, canonical and hreflang included, is readable from `document.head`
  under happy-dom, so a broken tag fails in watch mode without a build.
- **The icons** are `test/unit/icons.test.ts`'s: it reads the links out of
  `nuxt.config.ts` and checks each against `public/`.
- **The framework's own defaults** — a 200, `text/html`, the charset, the
  viewport — are nobody's. They are not this site's code.
- **The Enquiry's rules** are `test/unit/shared/enquiry.test.ts`'s, and the
  route's mapping of a refusal to a 400 is `test/nuxt/contact-route.test.ts`'s.
  The e2e file keeps one refusal, to prove the path is served.

That last one is the whole reason the project earns a second seam. `Terminal`'s
tests mock the Content module, and `app/data/` is outside the coverage
allowlist, so the wire from a data module to shipped HTML is the one join no
other test can see. The e2e project cannot mock that module — it runs a real
built server — which is exactly what qualifies it.

The rule that follows: **one assertion per seam, and nothing a `test/nuxt` test
already owns.** The seams are the login banner plus each of the three data
modules, asserted in the transcript block that consumes it. Which fields a
block prints, and how, stays in that component's own test file; re-proving it
here just buys a slower copy. Prefer a field carrying real copy over a
`[bracketed]` placeholder, which is only there until it is replaced.

Two mechanics this depends on:

- **Read the expected value from the data module; never spell it out.** Import
  `#data/profile` and assert on `profile.headline`, so replacing a
  placeholder does not touch the test.
- **Parse the HTML, don't regex it.** `happy-dom` is a devDependency and
  `test/e2e` is a `node` project, so the fetched string is parsed as a document
  — a parser, not a browser: script and stylesheet loading stays off. This is
  what makes an assertion scopable (below), and `.textContent` compares decoded
  text rather than escaped markup, which matters for any copy with an
  apostrophe in it.

**One missing address under `/es` is fetched too.** The server renders the
error page at `/__nuxt_error`, so only a real response shows whether the page
prints the address the Visitor asked for. Everything else about that page is
`test/nuxt/app.test.ts`'s.

A transcript block is found by the command it echoes, not by its `data-entry`
id — the ids are only `TOUR`'s order, and that order is `TOUR`'s to change.

**That each Locale's page is prerendered is asserted against the build, not a
response.** A static file and a per-request render serve the same HTML, so
`ssr.test.ts` checks for `public/index.html` and `public/es/index.html` in the
output `setup()` built, found through
`useTestContext().nuxt.options.nitro.output.dir`. Nitro prerenders under the
`node-server` preset the e2e build uses, so the check holds there; what it
cannot see is the Vercel preset's own layout. See ADR-0008.

**The dates a Visitor is served are asserted here too.** The build has no
Visitor, so the banner and the © ship in the page's Locale and UTC and are
re-dated once the page is mounted (ADR-0009). The composables' tests see the
fallback during setup, but only the prerendered HTML shows the page actually
ships it. The expected banner is formatted from the build's own instant, read
out of the inline payload (`$sbuilt-at`, decoded with `devalue`), with the
language and UTC spelled out rather than imported, so a changed fallback fails
here.

**Each Locale's page gets its own Content seams.** The Spanish page repeats
one assertion per data module against the Spanish modules, so a Locale wired
to another's Content fails. A file-level `beforeAll` fetches it: the server's
context is set around each test and cleared after it, so a `beforeAll` inside
a later `describe` finds none.

## Rules that are not obvious

**`@nuxt/test-utils/runtime` and `@nuxt/test-utils/e2e` cannot be used in the
same file.** They need different environments. This is why `test/nuxt` and
`test/e2e` are separate directories rather than one `test/` folder.

**Only `test/nuxt/` is in the Nuxt TypeScript context.** Nuxt includes
`test/nuxt/**` automatically, which is what makes `#imports` and auto-imports
resolve there. Tests elsewhere import everything they use by name. If a new
directory needs the Nuxt context, add it under `typescript.tsConfig.include` in
`nuxt.config.ts`.

**`test/unit` and `test/e2e` are type-checked in Nuxt's node project.** Nuxt
generates no project for them, so `nuxt.config.ts` adds both to
`typescript.nodeTsConfig.include`, along with the `~/`, `~~/`, `#data/` and
`#shared/` aliases. `vitest.config.ts` lists the same aliases for the run, so a
new one goes in both. That project has no auto-imports, which is the rule above
enforced by the compiler. A new test directory goes in the same list, or
`pnpm typecheck` never sees it.

**Unit tests must not reach for Nuxt features.** If a test in `test/unit` needs
an auto-import or a composable, it belongs in `test/nuxt` instead.

**Never sleep on the real clock.** The session prints output behind a
per-command think delay (`app/utils/shell.ts`). Tests fake the clock and run it out
with `vi.runAllTimersAsync()` — see `test/nuxt/session/use-session.test.ts`. A real-time
`setTimeout` wait is slow and fails on a loaded CI runner.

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

**A submit in `test/nuxt` goes through the real route; only BotID and Resend are stubbed.** Call
`useContactRoute()` (`test/nuxt/contact-route.ts`) at the top of the file. It
registers `server/api/contact.post.ts` as `/api/contact`, so a submit crosses the
route's own parse, its 400, the bot check, its 403 and `sendEnquiry`'s throw, and it returns the stand-in
for the `fetch` to Resend: `resend.mockRejectedValue(…)` for a network failure,
`resend.mockResolvedValue(new Response('…', { status: 422 }))` for a refusal, and
`emails(resend)` for what was sent. A failure-path test that forgets to name its
failure gets a 200 and ends `sent`, so it fails visibly instead of passing
because a request went nowhere.

Two consequences of the route being real:

- **The route's own 400 is out of `useEnquiry`'s reach.** The composable refuses
  a bad draft before it posts, so `test/nuxt/contact-route.test.ts` posts one
  with a direct `$fetch`.
- **The send is not instant.** A submit reaches Resend a few async hops later, so
  a test that counts sends or settles under fake timers waits with
  `await arrived(resend)` first.
- **The route needs what Nitro would give it.** The nuxt runtime has none of the
  server auto-imports, so the helper puts `defineEventHandler`, `readBody`,
  `createError`, `isSentByBot` and `sendEnquiry` on the global before it imports the route, and
  fills in the delivery config, which is empty there. A new auto-import in the
  route means one more line in the helper.

**BotID is a stand-in throughout the `nuxt` project.** Aliases in
`vitest.config.ts` point both `botid/client/core` and `botid/server` at
`test/nuxt/botid.ts`, because the real browser half replaces the global `fetch`
and loads a script only Vercel serves. Every Enquiry passes as a person's; for a
bot's, `checkBotId.mockResolvedValueOnce({ isBot: true })`. No test shows that
BotID recognises a real bot: that is checked on a Vercel deployment.

**`$fetch` still cannot be stubbed with `vi.stubGlobal`.** It is an auto-import,
not a global, so `mockNuxtImport('$fetch', …)` is the way if a test ever needs
it. Nothing does today. **Server code uses the real `fetch`, and that one does
stub:** `sendEnquiry` looks `fetch` up on the global at each call, so
`vi.stubGlobal('fetch', …)` replaces it and no mail leaves.

**A request's time limit is tested with `test/time-limit.ts`.** Fake timers do
not drive `AbortSignal.timeout`, so `useFakeClock()` puts it on them, and
`neverAnswers` and `stallsMidReply(status)` stand in for a `fetch` that only its
signal can end. For the browser's own limit, stub the global `fetch` with one of
them: `registerEndpoint` ignores the signal, so the real route cannot be cut off.

**An assertion against the whole page cannot fail. Scope it.** The same Content
is printed in more than one place, so a page-wide `toContain` is satisfied by a
region other than the one under test, and it stays green when the region under
test is wired to nothing. It has bitten three times, in two guises:

- **In `test/nuxt`** the login banner prints `profile.name` and
  `profile.headline` of its own, so a `toContain(profile.name)` made against the
  whole component passes even with the output's prop substituted. Scope to the
  block with `mountTerminal()`'s `output(cmd)` helper (issues #15, #16).
- **In `test/e2e`** the `<head>` carries `profile.name` twice — the document
  title and the description — so a page-wide assertion on it passes against an
  empty `<body>`. Worse, Content is not unique to its module: `'Rogue Fitness'`
  and `'Playfood'` are companies in **both** `roles` and `recommendations`, so
  Experience could vanish and an assertion on `roles[0].company` would stay
  green on the Recommendations block. Scope to `[data-banner]` or to the block
  `entry(cmd)` returns (issue #29).

Picking a value that happens to be unique today is not a fix: it rests on which
strings three data files happen not to share, and stops discriminating the
moment an edit reuses one. Scope the assertion instead.

## Adding a helper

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

**`test/unit/contrast.ts` is the palette's oracle.** It converts oklch to sRGB,
composites `in srgb` and returns a WCAG ratio, so a test can recompute what a
token renders at instead of trusting a number in a comment.
`theme-tokens.test.ts` parses each theme's tokens out of `main.css` and checks
every text role, the accent and the control edge on both the page and the
prompt bar's surface, in both themes. The oracle reproduced the interface
audit's measured ramp exactly (`/100` 18.10, `/60` 6.86, `/50` 5.07, `/45`
4.31), which is what makes it usable as one. Reuse it for any new colour pair rather than measuring by
hand — including the 3:1 WCAG 1.4.11 asks of a control's boundary.

## Proving a test can fail

**Red is a `FAIL` line, never a count of skipped.** A `-t` filter that matches no
test runs nothing and reports `N skipped`, which reads like a pass. Check that
the test you meant to run is listed as failing before you write the code, and as
passing after.

A test written against code that already works is green from the start, which
proves nothing. Break the code one way at a time and check that the test goes
red — and that it is the one that catches it. `useSession.ts` was covered this
way; the mutations and what each killed are on issue #14, and `Terminal.vue`'s
25 on issue #18.

**Sometimes the mutation is the only proof there is.** An assertion added to
`ssr.test.ts` against Content the page already prints is green on its first run,
and no ordering of the work makes it red — the code it tests shipped long ago.
There is nothing to do but break the render one way at a time; `ssr.test.ts`'s
seven are on issue #29. The same applies to any assertion added to code that
already works.

**Commit the green change before you mutate, and make the script refuse to run
a mutation that did not apply.** A mutation script reverts each break with
`git checkout -- <file>`, which restores from `HEAD` — so if the code under test
is still only in the working tree, the first revert deletes it. Every later
mutation then edits a file that no longer contains what it was looking for,
silently changes nothing, and runs against unmutated code. The failures that
come back are real, identical for every mutation, and prove nothing; the tell is
that each "mutation" kills exactly the same tests. Guard it:

```sh
if git diff --quiet -- "$FILE"; then
  echo "mutation did not apply"
  return
fi
```

This cost a re-apply and one worthless run on issue #47, using a script copied
from issue #29 — where the code under test was already merged, so reverting was
safe there and destructive here.

**A `.vue` file's template must name what it uses as a script binding.** The v8
provider counts branches in the compiled render function and maps them back
through the sourcemap. Nuxt's auto-import rewrites each template use of an
auto-imported name into a ternary,
`("commands" in _ctx ? _ctx.commands : _unref(commands))`, whose `_ctx` arm never
runs, so it surfaces as an uncovered `cond-expr` branch at a source position that
has none. `Terminal.vue` used to carry four of them, one for each time its
template named `commands` or `metaCommands`. Importing them explicitly makes them
script bindings, and the ternaries are gone. So in a `.vue` template, import what
you use explicitly rather than leaning on auto-import; if a branch is reported at
a position with no conditional, compile the template with `@vue/compiler-sfc`
and look for the rewrite before suspecting a missing test.

## Verifying what the browser actually paints

**No Vitest project can see colour, focus or geometry.** happy-dom computes no
styles, and the `e2e` project asserts the markup the server sent. So a claim
about a contrast ratio, a focus ring, an overflow or a tap target is not
something the suite can make — it needs a real browser, driven out of band. The
suite's job is then narrower and still worth doing: assert the **token** a
component renders, and recompute the **value** that token resolves to from the
stylesheet (see `test/unit/contrast.ts` above). Between them, the unit test
guards the number and the browser run proves the number reaches the element.

**Look before calling a layout, scroll or focus change done:** `pnpm look
"<command>"` runs one Command in Chromium and prints where its block landed
(`blockTop`, `blockHeight`, `atFoot`), where focus is, and any console error,
with a screenshot path to `Read`. `--width`, `--height` and `--scheme light`
cover a phone and the other theme. With no Command it looks at the page as
first loaded; `--selector <css>` scrolls to one element and shoots it alone,
and `--freeze <ms>` pauses every animation that far in, so a blink is caught
in the phase asked for rather than whichever the shot lands on. It reuses the dev server already running
from this checkout, found through `.nuxt/nuxt.lock`, and starts one for the run
otherwise, because a second `nuxt dev` beside a live one refuses to start. For
anything it does not cover, extend `scripts/look.mjs` rather than writing a
throwaway beside it.

`playwright-core` is already in `devDependencies`, and **ships no browser.** A
fresh clone fails with `Executable doesn't exist`; run `pnpm exec playwright-core
install chromium-headless-shell` first. Neither install nor CI does this,
because no committed test needs a browser.

**Measure contrast against the server built into `.output`**, not the dev
server, so what is measured is what deploys. Layout and scrolling are the same
in both, which is why `pnpm look` uses the faster one.

**Two traps make a contrast measurement silently wrong, in opposite
directions.** Both cost a full false result on issue #32:

- **`getComputedStyle(el).color` is not always `rgb()`.** Chrome serialises a
  `color-mix()` of `oklch` as `color(srgb 0.8 0.79 0.78)` — channels in 0–1, not
  0–255. Parsed as 8-bit, every colour collapses toward black and **every** pair
  reports ≈1.00:1, so the whole page looks like it fails.
- **`body` paints no background here.** The surface is `--color-base-100` on
  `:root`, so `getComputedStyle(document.body).backgroundColor` is
  `rgba(0, 0, 0, 0)`. Composited against pure black, every ratio comes out
  **higher** than the truth (5.53:1 where the real figure is 5.07:1), so the
  page looks like it passes.

The fix for the first is to let the browser do the conversion: paint the
computed value into a 1x1 canvas and read the pixel back with `getImageData`,
which is 8-bit sRGB whatever the input notation. The fix for the second is to
walk up from `body` to the first ancestor whose `backgroundColor` is not
transparent, and composite against that.

Sanity-check the harness before trusting it. A run where every element fails, or
where every element passes by a suspiciously even margin, is measuring the
harness rather than the page.

## CI

`.github/workflows/ci.yml` runs `lint`, `typecheck` and the full test suite
(all three projects) on every pull request and on pushes to `main`.
