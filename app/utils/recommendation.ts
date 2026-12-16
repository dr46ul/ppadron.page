import type { Recommendation } from '../data/recommendations'

/** How long a Recommendation is to read, in words across all its paragraphs. */
export function wordCount(recommendation: Recommendation) {
  return recommendation.quote.join(' ').match(/\S+/g)?.length ?? 0
}
