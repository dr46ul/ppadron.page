# Testing the Enquiry

**A submit in `test/nuxt` goes through the real route; only BotID and Resend are stubbed.** Call
`useContactRoute()` (`test/nuxt/contact-route.ts`) at the top of the file. It
registers `server/api/contact.post.ts` as `/api/contact`, so a submit crosses the
route's own parse, its 400, the bot check, its 403 and `sendEnquiry`'s throw, and it returns the stand-in
for the `fetch` to Resend: `resend.mockRejectedValue(…)` for a network failure,
`resend.mockResolvedValue(new Response('…', { status: 422 }))` for a refusal, and
`emails(resend)` for what was sent. A failure-path test that forgets to name its
failure gets a 200 and ends `sent`, so it fails visibly instead of passing
because a request went nowhere.

Two consequences of the route being real:

- **The route's own 400 is out of `useEnquiry`'s reach.** The composable refuses
  a bad draft before it posts, so `test/nuxt/contact-route.test.ts` posts one
  with a direct `$fetch`.
- **The send is not instant.** A submit reaches Resend a few async hops later, so
  a test that counts sends or settles under fake timers waits with
  `await arrived(resend)` first.
- **The route needs what Nitro would give it.** The nuxt runtime has none of the
  server auto-imports, so the helper puts `defineEventHandler`, `readBody`,
  `createError`, `isSentByBot` and `sendEnquiry` on the global before it imports the route, and
  fills in the delivery config, which is empty there. A new auto-import in the
  route means one more line in the helper.

**BotID is a stand-in throughout the `nuxt` project.** Aliases in
`vitest.config.ts` point both `botid/client/core` and `botid/server` at
`test/nuxt/botid.ts`, because the real browser half replaces the global `fetch`
and loads a script only Vercel serves. Every Enquiry passes as a person's; for a
bot's, `checkBotId.mockResolvedValueOnce({ isBot: true })`. No test shows that
BotID recognises a real bot: that is checked on a Vercel deployment.

**`$fetch` still cannot be stubbed with `vi.stubGlobal`.** It is an auto-import,
not a global, so `mockNuxtImport('$fetch', …)` is the way if a test ever needs
it. Nothing does today. **Server code uses the real `fetch`, and that one does
stub:** `sendEnquiry` looks `fetch` up on the global at each call, so
`vi.stubGlobal('fetch', …)` replaces it and no mail leaves.

**A request's time limit is tested with `test/time-limit.ts`.** Fake timers do
not drive `AbortSignal.timeout`, so `useFakeClock()` puts it on them, and
`neverAnswers` and `stallsMidReply(status)` stand in for a `fetch` that only its
signal can end. For the browser's own limit, stub the global `fetch` with one of
them: `registerEndpoint` ignores the signal, so the real route cannot be cut off.
