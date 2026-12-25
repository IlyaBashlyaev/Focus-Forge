import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useLocalStorage } from './useLocalStorage'

describe('useLocalStorage', () => {
  it('returns the initial value and writes it to `localStorage`', () => {
    const { result } = renderHook(() => useLocalStorage('key', { a: 1 }))

    expect(result.current[0]).toEqual({ a: 1 })
    expect(window.localStorage.getItem('key')).toBe('{"a":1}')
  })

  it('reads an existing stored value', () => {
    window.localStorage.setItem('key', JSON.stringify([1, 2, 3]))
    const { result } = renderHook(() => useLocalStorage<number[]>('key', []))

    expect(result.current[0]).toEqual([1, 2, 3])
  })

  it('falls back to the initial value for invalid JSON', () => {
    window.localStorage.setItem('key', '{not json')
    const { result } = renderHook(() => useLocalStorage('key', 'fallback'))

    expect(result.current[0]).toBe('fallback')
  })

  it('persists updates, including functional ones', () => {
    const { result } = renderHook(() => useLocalStorage('count', 0))

    act(() => result.current[1](5))
    expect(result.current[0]).toBe(5)
    expect(window.localStorage.getItem('count')).toBe('5')

    act(() => result.current[1]((current) => current + 1))
    expect(result.current[0]).toBe(6)
    expect(window.localStorage.getItem('count')).toBe('6')
  })
})
