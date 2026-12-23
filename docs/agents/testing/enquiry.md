# Testing the Enquiry

**In `test/nuxt` a submit goes through the real route; only BotID and Resend are
stubbed.** Call `useContactRoute()` (`test/nuxt/contact-route.ts`) at the top of
the file. It returns the stand-in for the `fetch` to Resend, which answers 200
until a test says otherwise:

- `resend.mockRejectedValue(…)` for a network failure,
- `resend.mockResolvedValue(new Response('…', { status: 422 }))` for a refusal,
- `emails(resend)` for what was sent.

What follows from the route being real:

- **Wait with `await arrived(resend)`** before counting sends or settling under
  fake timers: a submit reaches Resend a few async hops later.
- **The route's own 400 is out of `useEnquiry`'s reach**, because the composable
  refuses a bad draft before it posts. `test/nuxt/contact-route.test.ts` posts one
  with a direct `$fetch`.
- **The route imports what it uses by name**, from `h3` and `~~/server/utils`,
  because the nuxt runtime has none of Nitro's auto-imports. One left out fails as
  `… is not defined`, except `createError`: Nuxt has its own, as it has
  `useRuntimeConfig`, so the tests pass on the wrong one.

**BotID is a stand-in throughout the `nuxt` project**, through aliases in
`vitest.config.ts` to `test/nuxt/botid.ts`. Every Enquiry passes as a person's; for
a bot's, `checkBotId.mockResolvedValueOnce({ isBot: true })`. That BotID recognises
a real bot can only be checked on a Vercel deployment.

**Server code calls the real `fetch`, so `vi.stubGlobal('fetch', …)` replaces it**
and no mail leaves. `$fetch` is an auto-import rather than a global, so it takes
`mockNuxtImport` instead.

**A request's time limit is tested with `test/time-limit.ts`.** Fake timers do not
drive `AbortSignal.timeout`; `useFakeClock()` puts it on them. `neverAnswers` and
`stallsMidReply(status)` stand in for a `fetch` that only its signal can end. For
the browser's own limit, stub the global `fetch` with one of them:
`registerEndpoint` ignores the signal, so the real route cannot be cut off.
