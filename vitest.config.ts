import { fileURLToPath } from 'node:url'
import { defineVitestProject } from '@nuxt/test-utils/config'
import { defineConfig } from 'vitest/config'

// Nuxt gives its own project these; the unit and e2e projects need them here.
// `nodeTsConfig` in `nuxt.config.ts` has the same list for the typecheck.
const alias = {
  '~~': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, ''),
  '~': fileURLToPath(new URL('app', import.meta.url)),
  '#data': fileURLToPath(new URL('app/data', import.meta.url)),
  '#shared': fileURLToPath(new URL('shared', import.meta.url)),
}

const botid = fileURLToPath(new URL('test/nuxt/botid.ts', import.meta.url))

export default defineConfig({
  test: {
    // Root-level only: `coverage` inside a project config is a type error.
    // Enabled by `--coverage` on the `test` script, not `enabled: true`, so
    // `@nuxt/test-utils` sees the argv flag and turns on client source maps.
    coverage: {
      provider: 'v8',
      // An allowlist: only these trees are reported, and files under them that
      // no test loads are still listed (at 0%). app/data, nuxt.config.ts,
      // .nuxt and the test files never enter the report. `server/api/**` is
      // outside it deliberately — see docs/agents/testing.md.
      include: [
        'app/components/**',
        'app/composables/**',
        'app/utils/**',
        'server/utils/**',
        'shared/**',
      ],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      // The gate. `pnpm test` fails below these, and CI runs `pnpm test`.
      thresholds: {
        statements: 100,
        functions: 100,
        lines: 100,
        branches: 100,
      },
    },
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          include: ['test/unit/**/*.{test,spec}.ts'],
          environment: 'node',
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'e2e',
          include: ['test/e2e/**/*.{test,spec}.ts'],
          environment: 'node',
          testTimeout: 120_000,
        },
      },
      await defineVitestProject({
        resolve: {
          alias: {
            'botid/client/core': botid,
            'botid/server': botid,
          },
        },
        test: {
          name: 'nuxt',
          include: ['test/nuxt/**/*.{test,spec}.ts'],
          environment: 'nuxt',
        },
      }),
    ],
  },
})
