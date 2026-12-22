import { describe, expect, it } from 'vitest'
import { untilAborted } from '#shared/until-aborted'

/** Giving up mid-wait is covered by its callers, `isSentByBot` and `useEnquiry`. */
describe('untilAborted', () => {
  it('does not start waiting on a signal that has already ended', async () => {
    const outcome = await Promise.race([
      untilAborted(new Promise(() => {}), AbortSignal.abort('too late'))
        .catch((reason: unknown) => reason),
      new Promise(resolve => setImmediate(resolve, 'still waiting')),
    ])

    expect(outcome).toBe('too late')
  })
})
