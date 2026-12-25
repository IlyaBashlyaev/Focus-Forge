import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'
import { useChromeStorage } from './useChromeStorage'

let mock: ChromeMock

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
})

describe('useChromeStorage', () => {
  it('returns the initial value until the stored value is loaded, then reports ready', async () => {
    const { result } = renderHook(() => useChromeStorage('k', 'initial'))

    expect(result.current[0]).toBe('initial')
    expect(result.current[2]).toBe(false)

    await waitFor(() => expect(result.current[2]).toBe(true))
    expect(result.current[0]).toBe('initial')
  })

  it('loads an existing stored value', async () => {
    mock.chrome.storage.local.data.k = 'stored'
    const { result } = renderHook(() => useChromeStorage('k', 'initial'))

    await waitFor(() => expect(result.current[0]).toBe('stored'))
    expect(result.current[2]).toBe(true)
  })

  it('writes updates to `chrome.storage.local`', async () => {
    const { result } = renderHook(() => useChromeStorage('k', 0))
    await waitFor(() => expect(result.current[2]).toBe(true))

    act(() => result.current[1](3))

    expect(result.current[0]).toBe(3)
    expect(mock.chrome.storage.local.set).toHaveBeenCalledWith({ k: 3 })
  })

  it('supports functional updates that build on each other', async () => {
    const { result } = renderHook(() => useChromeStorage<number[]>('k', []))
    await waitFor(() => expect(result.current[2]).toBe(true))

    act(() => {
      result.current[1]((current) => [...current, 1])
      result.current[1]((current) => [...current, 2])
    })

    expect(result.current[0]).toEqual([1, 2])
    expect(mock.chrome.storage.local.data.k).toEqual([1, 2])
  })

  it('follows changes made elsewhere in the `local` area', async () => {
    const { result } = renderHook(() => useChromeStorage('k', 'initial'))
    await waitFor(() => expect(result.current[2]).toBe(true))

    await act(() => mock.chrome.storage.local.set({ k: 'from another page' }))

    expect(result.current[0]).toBe('from another page')
  })

  it('returns to the initial value when the key is removed', async () => {
    mock.chrome.storage.local.data.k = 'stored'
    const { result } = renderHook(() => useChromeStorage('k', 'initial'))
    await waitFor(() => expect(result.current[0]).toBe('stored'))

    await act(() => mock.chrome.storage.local.remove('k'))

    expect(result.current[0]).toBe('initial')
  })

  it('ignores other keys and other storage areas', async () => {
    const { result } = renderHook(() => useChromeStorage('k', 'initial'))
    await waitFor(() => expect(result.current[2]).toBe(true))

    await act(() => mock.chrome.storage.local.set({ other: 'x' }))
    await act(() => mock.chrome.storage.session.set({ k: 'session value' }))

    expect(result.current[0]).toBe('initial')
  })

  it('removes its `onChanged` listener on unmount', async () => {
    const { result, unmount } = renderHook(() => useChromeStorage('k', 'initial'))
    await waitFor(() => expect(result.current[2]).toBe(true))
    expect(mock.changeListeners.size).toBe(1)

    unmount()

    expect(mock.changeListeners.size).toBe(0)
  })

  it('does not apply a stored value that arrives after unmount', async () => {
    mock.chrome.storage.local.data.k = 'stored'
    const { result, unmount } = renderHook(() => useChromeStorage('k', 'initial'))
    unmount()

    await Promise.resolve()

    expect(result.current[0]).toBe('initial')
  })
})
