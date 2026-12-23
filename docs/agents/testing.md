# Testing

What every test in this repo needs. Then open the guide for the task:

| When you are                                                               | Read                                         |
| -------------------------------------------------------------------------- | -------------------------------------------- |
| writing or debugging a test in `test/nuxt`                                 | [`testing/nuxt.md`](testing/nuxt.md)         |
| testing the contact form, its route, BotID or a request's time limit       | [`testing/enquiry.md`](testing/enquiry.md)   |
| changing `ssr.test.ts`, or what the server render or the build ships       | [`testing/e2e.md`](testing/e2e.md)           |
| facing a failed coverage gate, or a file missing from the report           | [`testing/coverage.md`](testing/coverage.md) |
| adding a test that is green on its first run                               | [`testing/mutation.md`](testing/mutation.md) |
| changing layout, scrolling, focus or a colour, or missing Chromium locally | [`testing/browser.md`](testing/browser.md)   |

## Test-first

Every component, page, composable and util is built red → green → refactor, and
so is every conversion and refactor of one. Claude Code sessions call the Skill
tool with `tdd` before writing any test, and `codebase-design` when reshaping a
component's interface.

**Red is a `FAIL` line naming the test you wrote.** A `-t` filter that matches
nothing reports `N skipped`, which reads like a pass. A test that is green on its
first run has proved nothing yet: take it through
[`testing/mutation.md`](testing/mutation.md).

## Where a test goes

The directory decides the environment a test runs in:

| Directory   | Environment                  | For                                                  |
| ----------- | ---------------------------- | ---------------------------------------------------- |
| `test/unit` | `node`                       | Plain functions. No DOM, no Nuxt, no auto-imports.   |
| `test/nuxt` | `nuxt` (happy-dom)           | Components and composables needing the Nuxt runtime. |
| `test/e2e`  | `node` + a real built server | Only what only the server render can prove.          |

One file per subject, its path mirroring `app/` in kebab-case. Where that is not
enough to find it:

| Subject                                      | Test file                                |
| -------------------------------------------- | ---------------------------------------- |
| `app/app.vue` and its head, `app/error.vue`  | `test/nuxt/app.test.ts`                  |
| `useSession`, `useEnquiry`                   | `test/nuxt/session/`                     |
| `app/utils/<name>.ts`                        | `test/unit/utils/<name>.test.ts`         |
| `app/utils/<name>.ts` that needs the DOM     | `test/nuxt/<name>.test.ts`               |
| `server/utils/<name>.ts`, `shared/<name>.ts` | `test/unit/server/`, `test/unit/shared/` |
| `app/data/`, the real Content                | `test/unit/content.test.ts`              |

`content.test.ts` is the only place a bad data edit can fail, since every other
test is handed fixtures or reads its expected value back from `app/data/`. It
holds rules true of any Content, such as Roles most recent first, and leaves
wording alone.

**A new test directory or alias is registered twice.** `vitest.config.ts` has it
for the run and `typescript.nodeTsConfig` in `nuxt.config.ts` for the typecheck;
without the second, `pnpm typecheck` never sees it. Only `test/nuxt` is in Nuxt's
own TypeScript context, so tests elsewhere import everything they use by name.
`@nuxt/test-utils/runtime` and `@nuxt/test-utils/e2e` cannot share a file.

## What covered means

`pnpm test` and CI enforce 100% lines, functions, statements and branches on the
`coverage.include` list in `vitest.config.ts`. That is the **floor**. A subject is
covered when every branch is exercised **and** each of these it can meet has a
test:

- empty lists,
- optional fields absent,
- every state of a state machine,
- both ends of a range,
- the failure path.

Three rules keep the gate honest while you write the code:

- **A route handler in `server/api/` holds no logic.** It runs inside the server
  `e2e` starts as its own process, where v8 sees nothing, so it is outside the
  gate. It reads the body, calls into `server/utils/` or `shared/`, and maps a
  refusal to a status code; what it decides lives there, under a `test/unit` test.
  `server/api/contact.post.ts` is the worked example.
- **A page in `app/pages/` holds no logic either.** Nuxt compiles
  `definePageMeta(…)` to `false && {…}`, a branch no test can reach, so pages are
  outside the gate too. A page names its meta and renders one component.
- **A `.vue` template uses only what its script imports by name.** An
  auto-imported name in a template compiles to a ternary with a branch that never
  runs, and the gate reports it.

## Rules for every test

**Fake the clock.** The session prints behind a think delay
(`app/utils/shell.ts`), so run it out with `vi.runAllTimersAsync()`, as
`test/nuxt/session/use-session.test.ts` does. A wait on the real clock is slow and
fails on a loaded CI runner.

**Scope every assertion to the region under test.** The same Content is printed in
several places, so a page-wide `toContain` stays green when the region it was
written for is wired to nothing:

- In `test/nuxt` the login banner prints `profile.name` and `profile.headline`
  too. Scope to the block with `mountTerminal()`'s `output(cmd)`.
- In `test/e2e` the `<head>` carries `profile.name` twice, and some companies are
  in both `roles` and `recommendations`. Scope to `[data-banner]`, or to the block
  `entry(cmd)` returns.

A value that happens to be unique today is no substitute: the next Content edit can
reuse it.
