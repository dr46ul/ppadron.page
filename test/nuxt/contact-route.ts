import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterAll, beforeAll, beforeEach, vi } from 'vitest'
import contactRoute from '~~/server/api/contact.post'

/**
 * The real contact route is the endpoint; only BotID (./botid.ts) and the
 * `fetch` to Resend are stubbed, so a test cannot pass on a stub it forgot to install. Call it at the
 * top level of a test file; it answers 200 unless a test says otherwise.
 */
type Resend = ReturnType<typeof vi.fn<typeof fetch>>

export function useContactRoute() {
  const resend: Resend = vi.fn<typeof fetch>()
  let local: typeof fetch

  beforeAll(() => {
    local = globalThis.fetch
    registerEndpoint('/api/contact', contactRoute)
  })

  beforeEach(() => {
    resend.mockReset()
    resend.mockImplementation(async () => new Response('{}', { status: 200 }))
    // The test runtime's `$fetch` reaches `registerEndpoint` through the global
    // `fetch`, so only a request leaving the app goes to the stub.
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
      String(input).startsWith('/')
        ? local(input, init)
        : resend(input, init))

    // Empty in the test runtime, and `sendEnquiry` refuses an unconfigured
    // delivery.
    Object.assign(useRuntimeConfig(), {
      resendApiKey: 'test-key',
      enquiryTo: 'pavel@example.test',
      enquiryFrom: 'enquiries@example.test',
    })
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  return resend
}

export function emails(resend: Resend) {
  return resend.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
}

/**
 * A send that has been submitted has not necessarily reached Resend yet: it
 * crosses the route first.
 */
export function arrived(resend: Resend) {
  return vi.waitUntil(() => resend.mock.calls.length > 0)
}
