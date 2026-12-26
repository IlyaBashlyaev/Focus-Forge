/**
 * Move the item at `from` so that it ends up at index `to`; the items in between shift by
 * one. The input is not changed. An invalid index, or `from === to`, changes nothing, and
 * then the same array is returned, so that a caller can tell that nothing moved.
 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const inRange = (index: number) => Number.isInteger(index) && index >= 0 && index < list.length
  if (from === to || !inRange(from) || !inRange(to)) return list

  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
