/**
 * For work that takes no signal, or ignores the one it was given. The work
 * itself carries on; only the wait for it ends.
 *
 * @example untilAborted(new Promise(() => {}), AbortSignal.timeout(20)) // rejects after 20ms
 */
export function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      if (signal.aborted)
        reject(signal.reason)

      signal.addEventListener('abort', () => reject(signal.reason))
    }),
  ])
}
