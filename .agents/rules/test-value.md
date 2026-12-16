# A test earns its place by failing on a bug

A test is worth its upkeep when some plausible change to the code under it makes
it fail: a wrong branch, a dropped wire, a misconfigured module. A test that can
only fail when its own stub changes proves the stub, and every one of them is
a file the next refactor has to edit for nothing.

Ask of each `it`: **what mistake in the code turns this red?** No answer, and it
goes.

```ts
// ✅ Fails if the shell stops handing the module's links to the head, or the
//    base URL is wrong: both are this app's doing.
it('names each page\'s own URL and every Locale\'s alternate', async () => {
  expect(await headOnEachPage(() => ({ canonical: attribute('link[rel="canonical"]', 'href'), alternates: hreflangs() })))
    .toEqual({ en: { canonical: pageUrl.en, alternates }, es: { canonical: pageUrl.es, alternates } })
})

// ❌ `prefersReducedMotion` is one call to `matchMedia`; the test hands it an
//    answer and reads the same answer back.
it('reports reduced motion when the Visitor asks for it', () => {
  stubReducedMotion(true)
  expect(prefersReducedMotion()).toBe(true)
})
```

The shapes that come up:

- **A pass-through helper** (one call to the platform, one field read) has no
  test of its own. The callers' tests cover it, and the 100% gate says so. Drop
  the direct test and run `pnpm test`: a gate that still holds is the proof.
- **A framework or module default** is not this app's behaviour. Test the
  wiring the app owns, and what its own configuration decides, once.
- **One behaviour in several tests**: tags produced by one call, a value and
  its mirror (`title` and `og:title`) are one `it` comparing one value (see
  `one-expect-per-test.md`).
- **A helper with a decision in it** keeps its test, aimed at the decision:
  `endedSelection` is tested for the keyboard click (`detail: 0`) that a
  pointer-only caller test never makes.

This is a judgement no linter makes, so the review applies it to every test the
diff adds or changes.

Severity:

- ⚠️ MEDIUM — a test that no plausible bug in the code under it can fail, or
  several tests proving one behaviour. Name the test and the bug it cannot
  catch.
