import { afterEach, describe, expect, it } from 'vitest'
import { endedSelection } from '~/utils/selection'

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
