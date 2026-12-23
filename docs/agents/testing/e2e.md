# The SSR test

`test/e2e/ssr.test.ts` is the only test that sees the real `app/data/` Content
reach the HTML a Visitor is served: `Terminal`'s tests mock that module, and
`app/data/` is outside the coverage gate. It asserts **only what only the server
render or the build can prove, once per seam.**

| Seam                                                         | Why only here                                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| The theme script inline, and no `data-theme`                 | It is what the page carries before any JavaScript runs.                                                           |
| The login banner and each data module, in each Locale's page | A Locale wired to another's Content fails here alone.                                                             |
| The banner's date and the © year                             | The build has no Visitor, so they ship in the page's Locale and UTC (ADR-0009); only the HTML shows that it does. |
| A missing address under `/es`                                | The server renders the error page at `/__nuxt_error`, so only a response shows the address the Visitor asked for. |
| Each Locale's page as a static file                          | A static file and a per-request render serve the same HTML, so it checks the build's output directory (ADR-0008). |
| The images a link preview names                              | The tags are made in `app.vue` and the files by `pnpm og`; only a served page shows they agree.                   |
| One refused Enquiry                                          | It proves the path is served.                                                                                     |

Everything else has an owner elsewhere: the head in `test/nuxt/app.test.ts`, the
icons in `test/unit/icons.test.ts`, the Enquiry's rules in
`test/unit/shared/enquiry.test.ts`, the route's status codes in
`test/nuxt/contact-route.test.ts`, and the fields a block prints in that
component's own test. The framework's defaults (a 200, the charset, the viewport)
have none, being no code of this site's.

## Writing one

- **Post only an Enquiry the route refuses.** A valid one is delivered for real the
  moment `.env` holds a credential.
- **Read the expected Content from the data module**, as `profile.headline`, so a
  copy edit leaves the test alone. The fallback language and UTC are the exception:
  spell them out, so a changed fallback fails.
- **Query the parsed document**, with `parse()`. It lets an assertion be scoped, and
  `.textContent` compares decoded text where markup has escaped apostrophes.
- **Find a transcript block by the command it echoes**, with `entry(cmd)`. The
  `data-entry` ids are only `TOUR`'s order, which can change.
- **Fetch a page shared between `describe`s in the file-level `beforeAll`.** The
  server's context is cleared after each test, so one inside a later `describe`
  finds none.
- **The build uses Nitro's `node-server` preset**, so the Vercel preset's own layout
  is out of this test's sight.
