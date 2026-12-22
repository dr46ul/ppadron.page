import { describe, expect, it } from 'vitest'
import { checkBotId, initBotId } from './botid'
import { useContactRoute } from './contact-route'

const resend = useContactRoute()

/** `useEnquiry` refuses these before they post, so only a direct `$fetch` reaches the route's own 400. */
describe('the contact route', () => {
  it('refuses a body that is not an Enquiry with a 400', async () => {
    const outcome = await $fetch('/api/contact', {
      method: 'POST',
      body: { name: '' },
    })
      .catch((error: unknown) => error)

    expect(outcome).toMatchObject({ statusCode: 400 })
  })

  it('sends nothing to Resend for a body it refuses', async () => {
    await $fetch('/api/contact', {
      method: 'POST',
      body: { name: '' },
    }).catch(() => {})

    expect(resend).not.toHaveBeenCalled()
  })

  it('refuses an Enquiry from a bot with a 403, and sends nothing to Resend', async () => {
    checkBotId.mockResolvedValueOnce({ isBot: true })

    const outcome = await $fetch('/api/contact', {
      method: 'POST',
      body: {
        name: 'Dana Okafor',
        email: 'dana@example.test',
        message: 'Our checkout has three states and all of them are wrong.',
      },
    })
      .catch((error: unknown) => error)

    expect({ outcome, sends: resend.mock.calls.length })
      .toEqual({
        outcome: expect.objectContaining({ statusCode: 403 }),
        sends: 0,
      })
  })

  // Without the browser half, BotID takes every Visitor for a bot.
  it('is the one request BotID vouches for in the browser', () => {
    expect(initBotId.mock.calls).toEqual([
      [
        {
          protect: [
            { path: '/api/contact', method: 'POST' },
          ],
        },
      ],
    ])
  })
})
