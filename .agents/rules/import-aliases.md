# Imports use an alias, never `../`

An import that climbs out of its directory says where the importing file sits,
not where the module is. It breaks when the importing file moves, and the same
module is spelled differently at every depth.

| Alias      | Directory           | Example                        |
| ---------- | ------------------- | ------------------------------ |
| `#data/`   | `app/data/`         | `#data/experience`             |
| `#shared/` | `shared/`           | `#shared/enquiry`              |
| `~/`       | the rest of `app/`  | `~/utils/month`                |
| `~~/`      | the repository root | `~~/server/utils/send-enquiry` |

```ts
// ✅
import type { RoleProse } from '#data/experience'
import { roleOf } from '~~/test/nuxt/text-role'

// ❌
import type { RoleProse } from '../../app/data/experience'
import { roleOf } from '../../text-role'
```

A file in the same directory, or below it, is still imported with `./`.

`#data` is this repository's own, set under `alias` in `nuxt.config.ts`. The
rest come with Nuxt, which gives them all to the app, the server and
`test/nuxt`. `test/unit` and `test/e2e` get theirs from `vitest.config.ts` for
the run and from `typescript.nodeTsConfig` in `nuxt.config.ts` for the
typecheck.

Enforced by `local/no-parent-import` in `eslint.config.js`, for `import`,
`export … from`, `import()` and `import()` types.

Severity:

- ❌ HIGH — an import path with a `..` in it. `pnpm lint` fails, so the branch
  does not merge.
