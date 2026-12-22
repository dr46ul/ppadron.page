# Enquiries are not persisted

The contact form posts to a Nitro route which sends the Enquiry to Pavel as email via Resend. Nothing is written to a database, a file, or a third-party form service. An Enquiry exists only as the email it is delivered as. If the email API is down or the send throws, the message is lost.

We accepted that failure mode because the volume is a handful of enquiries a month, and adding storage means adding a database to a site that otherwise has no dynamic data, plus a personal-data retention obligation under GDPR for people who are merely asking a question. The mitigation is in the UI rather than the infrastructure: a failed send shows a clear error _and_ reveals the direct email address, so the worst case degrades to what the site would have done with a plain `mailto:` link, rather than to silence.

A send that gets no answer in time counts as failed, even though Resend may have accepted it. A retry of the same Enquiry within 24 hours is not delivered twice: each send carries a key made from its content, and Resend mails a key once.

Before an Enquiry is sent, Vercel BotID judges whether a bot is sending it, and a bot's is refused with the same error a failed send shows. The check is given the request's headers, the IP address among them, and the result of BotID's own check in the browser. It is not given the Enquiry. If the check fails or takes more than three seconds, the Enquiry is delivered unchecked and the problem is logged: some spam during an outage costs less than a lost client.

## Consequences

A lost enquiry is a lost client, and there is no record to recover it from. If enquiry volume ever becomes high enough that this is a real risk, the fix is a persistence layer plus a retention policy — both, not just the first.

This decision is what makes the privacy line under the submit button accurate: "Your message is emailed to me and stored nowhere else." If persistence is ever added, that copy has to change in the same commit.
