import type { Recommendation } from '../data/recommendations'

/** @example wordCount({ ...recommendation, quote: ['Two words.', 'And three more.'] }) // 5 */
export function wordCount(recommendation: Recommendation) {
  return recommendation.quote.join(' ').match(/\S+/g)?.length ?? 0
}
