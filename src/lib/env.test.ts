import { describe, expect, it, vi } from 'vitest'
import { createChromeMock } from '../test/chromeMock'
import { isExtension } from './env'

describe('isExtension', () => {
  it('is false when there is no `chrome` global', () => {
    expect(isExtension()).toBe(false)
  })

  it('is false in a plain browser page where `chrome` has no storage', () => {
    vi.stubGlobal('chrome', { loadTimes: () => ({}) })
    expect(isExtension()).toBe(false)
  })

  it('is false without an extension id', () => {
    vi.stubGlobal('chrome', { runtime: {}, storage: { local: {} } })
    expect(isExtension()).toBe(false)
  })

  it('is true inside an extension with `chrome.storage.local`', () => {
    createChromeMock().install()
    expect(isExtension()).toBe(true)
  })
})
