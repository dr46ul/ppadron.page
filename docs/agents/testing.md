# Testing

How tests are organised in this repo, and where a new one goes.

## Read the guide for what you are doing

| When you are                                                                              | Read                                         |
| ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| writing or debugging a test in `test/nuxt`                                                | [`testing/nuxt.md`](testing/nuxt.md)         |
| testing the contact form, its route, BotID or a request's limit                           | [`testing/enquiry.md`](testing/enquiry.md)   |
| adding to `ssr.test.ts`                                                                   | [`testing/e2e.md`](testing/e2e.md)           |
| facing a failed coverage gate, or a file missing from the report                          | [`testing/coverage.md`](testing/coverage.md) |
| adding a test for code that already works                                                 | [`testing/mutation.md`](testing/mutation.md) |
| changing layout, scrolling, focus or a colour, or installing the browser `pnpm look` uses | [`testing/browser.md`](testing/browser.md)   |

## The three projects

`vitest.config.ts` defines three Vitest projects. The directory a file sits in
decides which environment it runs in, so **put the file in the right directory
and there is nothing else to configure**.

| Directory   | Project | Environment                  | For                                                  |
| ----------- | ------- | ---------------------------- | ---------------------------------------------------- |
| `test/unit` | `unit`  | `node`                       | Plain functions. No DOM, no Nuxt, no auto-imports.   |
| `test/nuxt` | `nuxt`  | `nuxt` (happy-dom)           | Components and composables needing the Nuxt runtime. |
| `test/e2e`  | `e2e`   | `node` + a real built server | Only what only the server render can prove.          |

Run one at a time with `pnpm test:unit`, `pnpm test:nuxt`, `pnpm test:e2e`
(watch mode), or the whole suite once with `pnpm test` — the only one of the
four that measures coverage.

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

## Test-first

Every component, page, composable and util is built red → green → refactor:
write the test, run it and **watch it fail**, then write the code that turns it
green, then tidy. A test that passes on its first run has not proved anything;
break the code and confirm it goes red before moving on. Claude Code sessions
call the Skill tool with `tdd` before writing any test, and `codebase-design`
when reshaping a component's interface.

This applies to conversions and refactors too, not only greenfield code: the
first commit of a change is the test that describes the new behaviour.

**Red is a `FAIL` line, never a count of skipped.** A `-t` filter that matches no
test runs nothing and reports `N skipped`, which reads like a pass. Check that
the test you meant to run is listed as failing before you write the code, and as
passing after.

## What covered means

`pnpm test` (and CI) enforces 100% lines, functions, statements and branches on
`app/*.vue`, `app/components/**`, `app/composables/**`, `app/plugins/**`,
`app/utils/**`, `server/utils/**` and `shared/**`.
A new uncovered branch fails the run: cover it, or read
[`testing/coverage.md`](testing/coverage.md) if it sits where the source has no
conditional.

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

100% is the **floor**, not the definition. A subject is covered when every branch is
exercised **and** the edge cases a reviewer would ask about have a test:

- empty lists,
- optional fields absent,
- every state of a state machine,
- both ends of a range,
- the failure path.

Full coverage with none of these is a green gate over an untested component.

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

### What belongs in the Content invariants test

Every other test is handed fixtures or reads a value back from `app/data/`, so
`test/unit/content.test.ts` is the only place a bad data edit can fail. It holds
rules that are true of any Content: no `[bracketed]` placeholder, Roles most
recent first, no shared `since` or slug, every slug a valid path segment. It
never asserts wording.

While Pavel still owes Content, the placeholder test is **meant** to be red, and
its failure message lists the fields left. That is what holds the branch back.

## Rules for every test

**Never sleep on the real clock.** The session prints output behind a
per-command think delay (`app/utils/shell.ts`). Tests fake the clock and run it out
with `vi.runAllTimersAsync()` — see `test/nuxt/session/use-session.test.ts`. A real-time
`setTimeout` wait is slow and fails on a loaded CI runner.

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

## CI

`.github/workflows/ci.yml` runs `lint`, `typecheck` and the full test suite
(all three projects) on every pull request and on pushes to `main`.
