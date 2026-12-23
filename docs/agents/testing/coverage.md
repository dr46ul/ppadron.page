# Reading the coverage report

**Measure with the `nuxt` project in the run**: `pnpm test`, or, for the same
numbers without the build, `pnpm vitest run --project unit --project nuxt --coverage`.
Only `nuxt` has the Vue plugin, so a run without it prints
`Failed to parse …/Terminal.vue. Excluding it from coverage.` for every SFC, and
fails the gate over files nobody broke.

**In an agent shell the table leaves out every file at 100%**, so a missing file may
be complete or never counted. Vitest detects the agent, and
`--coverage.skipFull=false` does not bring the rows back. Every counted file is a
key in `coverage/coverage-summary.json`, and `total` is the gate's own figure:

```sh
node -e "const s = require('./coverage/coverage-summary.json'); for (const [f, c] of Object.entries(s)) console.log(c.branches.pct, c.lines.pct, f)"
```

**A branch reported where the source has no conditional is an auto-import in a
template.** Nuxt rewrites each use into
`("commands" in _ctx ? _ctx.commands : _unref(commands))`, whose `_ctx` arm never
runs. Import the name in the script and it is gone. If it stays, compile the
template with `@vue/compiler-sfc` and look for the ternary before suspecting a
missing test.
