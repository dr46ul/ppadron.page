import { vi } from 'vitest'

/**
 * Stands in for both halves of BotID in the `nuxt` project, through the
 * aliases in vitest.config.ts. The real browser half replaces the global
 * `fetch` and loads a script only Vercel serves.
 */
export const initBotId = vi.fn()

export const checkBotId = vi.fn(async () => ({ isBot: false }))
