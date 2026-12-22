import { checkBotId } from 'botid/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isSentByBot } from '~~/server/utils/is-sent-by-bot'
import { useFakeClock } from '~~/test/time-limit'

vi.mock('botid/server', () => ({
  checkBotId: vi.fn(),
}))

const check = vi.mocked(checkBotId)

type Verdict = Awaited<ReturnType<typeof checkBotId>>

function verdict(isBot: boolean): Verdict {
  return {
    isBot,
    isHuman: !isBot,
    isVerifiedBot: false,
    verifiedBotName: undefined,
    verifiedBotCategory: undefined,
    bypassed: false,
    classificationReason: undefined,
    classificationCategory: undefined,
  }
}

let log: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  log.mockRestore()
  check.mockReset()
})

describe('isSentByBot', () => {
  it.each([
    ['a bot', true],
    ['a person', false],
  ])('repeats the verdict on %s, and logs nothing', async (_, isBot) => {
    check.mockResolvedValue(verdict(isBot))

    expect({ answer: await isSentByBot(), logged: log.mock.calls.length })
      .toEqual({ answer: isBot, logged: 0 })
  })

  it('lets the request through and logs why when the check throws', async () => {
    const problem = new Error('no OIDC token')
    check.mockRejectedValue(problem)

    expect({ answer: await isSentByBot(), logged: log.mock.calls })
      .toEqual({
        answer: false,
        logged: [
          [
            expect.any(String),
            problem,
          ],
        ],
      })
  })

  it('lets the request through and logs it when the reply carries no verdict', async () => {
    // What `checkBotId` makes of an error reply from Vercel, whatever its type says.
    const reply = verdict(false)
    Reflect.deleteProperty(reply, 'isBot')
    check.mockResolvedValue(reply)

    expect({ answer: await isSentByBot(), logged: log.mock.calls.length })
      .toEqual({ answer: false, logged: 1 })
  })

  it('stops waiting after three seconds, lets the request through and logs it', async () => {
    useFakeClock()
    check.mockReturnValue(new Promise(() => {}))

    let answer: boolean | 'waiting' = 'waiting'
    void isSentByBot().then(verdict => answer = verdict)
    await vi.advanceTimersByTimeAsync(2_999)
    const before = answer
    await vi.advanceTimersByTimeAsync(1)

    expect({ before, answer, logged: log.mock.calls.length })
      .toEqual({ before: 'waiting', answer: false, logged: 1 })
  })
})
