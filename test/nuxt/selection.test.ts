import { afterEach, describe, expect, it } from 'vitest'
import { endedSelection, hasSelection } from '~/utils/selection'

/** Selects some printed text, the way a drag across it would. */
function select() {
  const text = document.createElement('p')
  text.textContent = 'Acme'
  document.body.append(text)
  window.getSelection()!.selectAllChildren(text)
}

describe('selection', () => {
  afterEach(() => {
    window.getSelection()!.removeAllRanges()
    document.body.replaceChildren()
  })

  describe('hasSelection', () => {
    it('is true while text is selected', () => {
      select()

      expect(hasSelection()).toBe(true)
    })

    it('is false with nothing selected', () => {
      expect(hasSelection()).toBe(false)
    })
  })

  describe('endedSelection', () => {
    it('takes a pointer click over selected text for the end of a drag', () => {
      select()

      expect(endedSelection(new MouseEvent('click', { detail: 1 }))).toBe(true)
    })

    it('takes a pointer click with nothing selected for a click', () => {
      expect(endedSelection(new MouseEvent('click', { detail: 1 }))).toBe(false)
    })

    it('takes a keyboard click for a click, whatever is selected', () => {
      select()

      expect(endedSelection(new MouseEvent('click', { detail: 0 }))).toBe(false)
    })
  })
})
