import { describe, expect, it } from 'vitest'
import { moveItem } from './reorder'

const LIST = ['a', 'b', 'c', 'd']

describe('moveItem', () => {
  it('moves an item down; the items in between shift up', () => {
    expect(moveItem(LIST, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  })

  it('moves an item up; the items in between shift down', () => {
    expect(moveItem(LIST, 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('swaps neighbours', () => {
    expect(moveItem(LIST, 1, 2)).toEqual(['a', 'c', 'b', 'd'])
    expect(moveItem(LIST, 2, 1)).toEqual(['a', 'c', 'b', 'd'])
  })

  it('moves to the first and to the last place', () => {
    expect(moveItem(LIST, 2, 0)).toEqual(['c', 'a', 'b', 'd'])
    expect(moveItem(LIST, 1, 3)).toEqual(['a', 'c', 'd', 'b'])
  })

  it('keeps the length and the items', () => {
    const moved = moveItem(LIST, 0, 3)

    expect(moved).toHaveLength(LIST.length)
    expect([...moved].sort()).toEqual(LIST)
  })

  it('does not change its input', () => {
    const input = [...LIST]

    moveItem(input, 0, 3)

    expect(input).toEqual(LIST)
  })

  it('returns the same array when nothing moves', () => {
    expect(moveItem(LIST, 2, 2)).toBe(LIST)
  })

  it.each([
    [-1, 2],
    [2, -1],
    [4, 0],
    [0, 4],
    [1.5, 2],
    [0, Number.NaN],
  ])('returns the same array for the invalid move %s -> %s', (from, to) => {
    expect(moveItem(LIST, from, to)).toBe(LIST)
  })

  it('works with an empty list and a list of one', () => {
    expect(moveItem([], 0, 1)).toEqual([])
    const one = ['a']
    expect(moveItem(one, 0, 0)).toBe(one)
  })

  it('moves objects without copying them', () => {
    const first = { id: 1 }
    const second = { id: 2 }

    const [a, b] = moveItem([first, second], 0, 1)

    expect(a).toBe(second)
    expect(b).toBe(first)
  })
})
