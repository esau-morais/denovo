/** On a slow computer the first frame can still show the old row. Its focus is lost when it goes, so this looks again. */
export function focusSoon(...ids: string[]) {
  const end = performance.now() + 1000
  const focus = () =>
    ids
      .map((id) => document.getElementById(id))
      .find((x) => x !== null)
      ?.focus()
  const again = () => {
    if (document.activeElement === document.body) focus()
    if (performance.now() < end) requestAnimationFrame(again)
  }
  requestAnimationFrame(() => {
    focus()
    again()
  })
}
