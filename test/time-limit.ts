import { onTestFinished, vi } from 'vitest'

/** Fake timers leave the real `AbortSignal.timeout` on the real clock. */
export function useFakeClock() {
  vi.useFakeTimers()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((limit) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new Error('timed out')), limit)
    return controller.signal
  })

  onTestFinished(() => {
    timeout.mockRestore()
    vi.useRealTimers()
  })
}

/** Like the real `fetch`, both of these end only when their signal does. */
export function neverAnswers(_: unknown, init?: RequestInit) {
  return new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  })
}

/** The status arrives and the body never does. */
export function stallsMidReply(status: number) {
  return async (_: unknown, init?: RequestInit) => new Response(
    new ReadableStream({
      start(body) {
        init?.signal?.addEventListener('abort', () => body.error(init.signal?.reason))
      },
    }),
    { status },
  )
}
