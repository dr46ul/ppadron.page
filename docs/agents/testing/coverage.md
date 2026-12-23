# Reading the coverage report

**Only a run that includes the `nuxt` project measures coverage.** A file no
test loaded is parsed for the report through the first project whose Vite
server can read it, and only `nuxt` has the Vue plugin. A run without it —
`--project unit`, `--project e2e` — prints
`Failed to parse …/Terminal.vue. Excluding it from coverage.` for every SFC and
drops them from the report, and whatever only the missing project's tests load
reports 0%. A `--project` run with `--coverage` therefore fails the gate over
files nobody broke. `pnpm test` runs all three projects, which is why it is the
gate. `pnpm vitest run --project unit --project nuxt --coverage` gives the same
numbers without the build, because `e2e` contributes nothing: v8 sees
nothing of the server it starts as its own process.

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

## A branch reported where there is none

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
