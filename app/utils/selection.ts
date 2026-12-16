export function hasSelection() {
  return window.getSelection()!.toString() !== ''
}

export function endedSelection(click: MouseEvent) {
  const fromPointer = click.detail > 0
  return fromPointer && hasSelection()
}
