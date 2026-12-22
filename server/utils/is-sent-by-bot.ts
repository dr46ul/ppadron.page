import { checkBotId } from 'botid/server'
import { untilAborted } from '#shared/until-aborted'

// With Resend's own limit in send-enquiry.ts, still inside the browser's in
// useEnquiry.ts, so a slow check does not cost the Visitor an answer.
const CHECK_LIMIT_MS = 3_000

export async function isSentByBot(): Promise<boolean> {
  try {
    const { isBot } = await untilAborted(checkBotId(), AbortSignal.timeout(CHECK_LIMIT_MS))

    // `checkBotId` never looks at the status of Vercel's reply, so an error
    // reply arrives here as a verdict with nothing in it.
    if (typeof isBot !== 'boolean')
      throw new TypeError('BotID replied without a verdict')

    return isBot
  }
  catch (error) {
    // Some spam during an outage costs less than a lost client
    // (docs/adr/0003-enquiries-are-not-persisted.md).
    console.error('BotID could not check an Enquiry, so it is delivered unchecked', error)
    return false
  }
}
