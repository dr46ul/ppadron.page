/** Whether any text on the page is selected. */
export function hasSelection() {
  return window.getSelection()!.toString() !== ''
}

/**
 * Whether a click ended a text selection, so it is not a request. Selecting
 * text by dragging across it also ends in a click. A pointer click has already
 * collapsed any older selection, so one still standing is this gesture's. The
 * keyboard collapses nothing, and its click (detail 0) has to work with text
 * selected anywhere on the page.
 */
export function endedSelection(event: MouseEvent) {
  return event.detail > 0 && hasSelection()
}
