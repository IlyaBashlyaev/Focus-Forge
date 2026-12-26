import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAddictions } from './useAddictions'

const KEY = 'focus-forge-addictions'

describe('useAddictions', () => {
  it('starts with the two default addictions', () => {
    const { result } = renderHook(() => useAddictions())

    expect(result.current.addictions.map((a) => a.name)).toEqual(['Social Media', 'Video Games'])
  })

  it('adds a trimmed addiction with a generated id and stores it', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.addAddiction('  Doomscrolling  '))

    const added = result.current.addictions.at(-1)
    expect(added?.name).toBe('Doomscrolling')
    expect(added?.id).toBeTruthy()
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toHaveLength(3)
  })

  it('ignores empty names', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.addAddiction(''))
    act(() => result.current.addAddiction('    '))

    expect(result.current.addictions).toHaveLength(2)
  })

  it('ignores duplicates regardless of case', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.addAddiction('social media'))
    act(() => result.current.addAddiction('VIDEO GAMES'))

    expect(result.current.addictions).toHaveLength(2)
  })

  it('removes an addiction by id and keeps the others', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.removeAddiction('social-media'))

    expect(result.current.addictions).toEqual([{ id: 'video-games', name: 'Video Games' }])
  })

  it('can remove every addiction and persists the empty list', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.removeAddiction('social-media'))
    act(() => result.current.removeAddiction('video-games'))

    expect(result.current.addictions).toEqual([])
    expect(window.localStorage.getItem(KEY)).toBe('[]')
  })

  it('replaces the whole list and stores it', () => {
    const { result } = renderHook(() => useAddictions())
    const next = [{ id: 'x', name: 'Snacking' }]

    act(() => result.current.replaceAddictions(next))

    expect(result.current.addictions).toEqual(next)
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(next)
  })

  it('moves an addiction to another place and stores the new order', () => {
    const { result } = renderHook(() => useAddictions())
    act(() => result.current.addAddiction('Snacking'))

    act(() => result.current.moveAddiction(2, 0))

    const names = (list: { name: string }[]) => list.map((addiction) => addiction.name)
    expect(names(result.current.addictions)).toEqual(['Snacking', 'Social Media', 'Video Games'])
    expect(names(JSON.parse(window.localStorage.getItem(KEY)!))).toEqual([
      'Snacking',
      'Social Media',
      'Video Games',
    ])
  })

  it('keeps the order when it is loaded again', () => {
    const first = renderHook(() => useAddictions())
    act(() => first.result.current.moveAddiction(1, 0))
    first.unmount()

    const second = renderHook(() => useAddictions())

    expect(second.result.current.addictions.map((addiction) => addiction.id)).toEqual([
      'video-games',
      'social-media',
    ])
  })

  it('ignores a move that is out of range', () => {
    const { result } = renderHook(() => useAddictions())

    act(() => result.current.moveAddiction(0, 5))
    act(() => result.current.moveAddiction(-1, 0))

    expect(result.current.addictions.map((addiction) => addiction.id)).toEqual([
      'social-media',
      'video-games',
    ])
  })

  it('adds a new addiction at the end of the chosen order', () => {
    const { result } = renderHook(() => useAddictions())
    act(() => result.current.moveAddiction(1, 0))

    act(() => result.current.addAddiction('Snacking'))

    expect(result.current.addictions.map((addiction) => addiction.name)).toEqual([
      'Video Games',
      'Social Media',
      'Snacking',
    ])
  })

  it('loads previously stored addictions', () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ id: 'x', name: 'Snacking' }]))
    const { result } = renderHook(() => useAddictions())

    expect(result.current.addictions).toEqual([{ id: 'x', name: 'Snacking' }])
  })
})
