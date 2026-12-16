import type { Recommendation } from '../../../app/data/recommendations'
import { describe, expect, it } from 'vitest'
import { wordCount } from '../../../app/utils/recommendation'

function recommendation(quote: string[]): Recommendation {
  return {
    name: 'Dana Whitfield',
    title: 'Engineering Manager',
    company: 'Acme',
    quote,
  }
}

describe('wordCount', () => {
  it('counts the words across every paragraph of the quote', () => {
    expect(wordCount(recommendation(['Ships on time.', 'Writes it down.']))).toBe(6)
  })

  it('counts a word that runs into punctuation once', () => {
    expect(wordCount(recommendation(['Careful—and kind.']))).toBe(2)
  })

  it('does not count the whitespace around and between words', () => {
    expect(wordCount(recommendation(['  Ships \n on\ttime  ']))).toBe(3)
  })

  it('counts a quote with no paragraphs as nought', () => {
    expect(wordCount(recommendation([]))).toBe(0)
  })

  it('counts a quote of blank paragraphs as nought', () => {
    expect(wordCount(recommendation(['', '   ']))).toBe(0)
  })
})
