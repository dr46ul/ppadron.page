import type { Enquiry } from '#shared/enquiry'
import { createHash } from 'node:crypto'

export interface EnquiryDelivery {
  apiKey: string
  to: string
  from: string
}

const RESEND_EMAILS = 'https://api.resend.com/emails'

// Shorter than the browser's own limit in useEnquiry.ts, so a Visitor normally
// hears from the route rather than from a dropped connection.
const RESEND_LIMIT_MS = 10_000

export async function sendEnquiry(
  enquiry: Enquiry,
  delivery: EnquiryDelivery,
): Promise<void> {
  if (!delivery.apiKey || !delivery.to || !delivery.from)
    throw new Error('Enquiry delivery is not configured')

  const body = JSON.stringify({
    from: delivery.from,
    to: delivery.to,
    reply_to: enquiry.email,
    subject: `Enquiry from ${enquiry.name}`,
    // `reply_to` alone would leave the address invisible in most clients,
    // and it is the only way back to the Visitor if a reply bounces.
    text: `${enquiry.name} <${enquiry.email}>\n\n${enquiry.message}\n`,
  })

  const response = await fetch(RESEND_EMAILS, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${delivery.apiKey}`,
      'Content-Type': 'application/json',
      // A send that timed out may still have been accepted. For 24 hours Resend
      // answers a repeated key without mailing again, so a retry is safe.
      'Idempotency-Key': createHash('sha256').update(body).digest('hex'),
    },
    body,
    signal: AbortSignal.timeout(RESEND_LIMIT_MS),
  })

  // Throwing is the contract the client depends on: `submit()` in useEnquiry.ts
  // distinguishes only resolve from reject, and a rejected send is what reveals
  // the direct address (docs/adr/0003-enquiries-are-not-persisted.md).
  if (!response.ok)
    throw new Error(`Resend refused the Enquiry: ${await response.text()}`)
}
