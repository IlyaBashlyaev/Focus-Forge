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

  it('loads previously stored addictions', () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ id: 'x', name: 'Snacking' }]))
    const { result } = renderHook(() => useAddictions())

    expect(result.current.addictions).toEqual([{ id: 'x', name: 'Snacking' }])
  })
})
