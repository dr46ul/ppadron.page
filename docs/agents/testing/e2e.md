# What belongs in the SSR test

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
  what makes an assertion scopable (see "Rules for every test" in
  [`testing.md`](../testing.md)), and `.textContent` compares decoded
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

## A route

What the e2e project adds for a route is the one thing only it can prove: that
the path is served at all. `ssr.test.ts` posts a body that is not an Enquiry and
expects a 400. It never posts a valid one — validation is refused before
delivery is reached, so nothing leaves, and a valid Enquiry would be delivered
for real the moment a credential exists in `.env`.
