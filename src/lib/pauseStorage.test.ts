import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'
import {
  BYPASSES_KEY,
  BYPASS_OPTIONS,
  DEFAULT_PAUSE_SETTINGS,
  PAUSE_RESISTED_KEY,
  PAUSE_SETTINGS_KEY,
  PAUSE_SITES_KEY,
  PAUSE_STATS_KEY,
  WAIT_OPTIONS,
  incrementResisted,
  readBypasses,
  readSettings,
  readSites,
  recordVisit,
  resolveSettings,
  setBypass,
} from './pauseStorage'

let mock: ChromeMock

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
})

describe('constants', () => {
  it('offers the documented options and defaults', () => {
    expect(WAIT_OPTIONS).toEqual([5, 10, 20, 30])
    expect(BYPASS_OPTIONS).toEqual([1, 5, 10, 20, 30])
    expect(DEFAULT_PAUSE_SETTINGS).toEqual({ enabled: true, waitSeconds: 5, bypassMinutes: 10 })
  })

  it('has default values that are allowed options', () => {
    expect(WAIT_OPTIONS).toContain(DEFAULT_PAUSE_SETTINGS.waitSeconds)
    expect(BYPASS_OPTIONS).toContain(DEFAULT_PAUSE_SETTINGS.bypassMinutes)
  })
})

describe('resolveSettings', () => {
  it('returns the defaults for nothing stored', () => {
    expect(resolveSettings(undefined)).toEqual(DEFAULT_PAUSE_SETTINGS)
    expect(resolveSettings({})).toEqual(DEFAULT_PAUSE_SETTINGS)
  })

  it('keeps valid stored values', () => {
    expect(resolveSettings({ enabled: false, waitSeconds: 20, bypassMinutes: 30 })).toEqual({
      enabled: false,
      waitSeconds: 20,
      bypassMinutes: 30,
    })
  })

  it('snaps values to the nearest allowed option', () => {
    expect(resolveSettings({ waitSeconds: 1 }).waitSeconds).toBe(5)
    expect(resolveSettings({ waitSeconds: 14 }).waitSeconds).toBe(10)
    expect(resolveSettings({ waitSeconds: 999 }).waitSeconds).toBe(30)
    expect(resolveSettings({ bypassMinutes: 2 }).bypassMinutes).toBe(1)
    expect(resolveSettings({ bypassMinutes: 12 }).bypassMinutes).toBe(10)
    expect(resolveSettings({ bypassMinutes: 100 }).bypassMinutes).toBe(30)
  })

  it('falls back to the defaults for values that are not finite numbers', () => {
    const broken = { waitSeconds: 'x', bypassMinutes: NaN } as unknown as Partial<
      typeof DEFAULT_PAUSE_SETTINGS
    >
    expect(resolveSettings(broken)).toEqual(DEFAULT_PAUSE_SETTINGS)
    expect(resolveSettings({ waitSeconds: Infinity }).waitSeconds).toBe(5)
  })

  it('treats only an explicit `false` as disabled', () => {
    expect(resolveSettings({ enabled: false }).enabled).toBe(false)
    expect(resolveSettings({ enabled: undefined }).enabled).toBe(true)
    expect(resolveSettings({ enabled: 0 as unknown as boolean }).enabled).toBe(true)
  })
})

describe('readSites', () => {
  it('returns an empty list when nothing is stored', async () => {
    expect(await readSites()).toEqual([])
  })

  it('returns the stored sites', async () => {
    const sites = [{ id: '1', hostname: 'youtube.com', addictionId: null }]
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = sites
    expect(await readSites()).toEqual(sites)
  })

  it('returns an empty list for corrupt data', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = 'oops'
    expect(await readSites()).toEqual([])
  })
})

describe('readSettings', () => {
  it('resolves the stored settings', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { waitSeconds: 12 }
    expect(await readSettings()).toEqual({ enabled: true, waitSeconds: 10, bypassMinutes: 10 })
  })

  it('returns the defaults when nothing is stored', async () => {
    expect(await readSettings()).toEqual(DEFAULT_PAUSE_SETTINGS)
  })
})

describe('bypasses', () => {
  it('reads an empty map when nothing is stored', async () => {
    expect(await readBypasses()).toEqual({})
  })

  it('stores a bypass in `chrome.storage.session` for the given minutes', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    await setBypass('youtube.com', 5)

    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toEqual({
      'youtube.com': 1_000_000 + 5 * 60_000,
    })
    expect(mock.chrome.storage.local.data[BYPASSES_KEY]).toBeUndefined()
    expect(await readBypasses()).toEqual({ 'youtube.com': 1_300_000 })
  })

  it('drops expired bypasses and keeps active ones', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    mock.chrome.storage.session.data[BYPASSES_KEY] = {
      'old.com': 999_999,
      'active.com': 2_000_000,
    }

    await setBypass('new.com', 1)

    expect(await readBypasses()).toEqual({
      'active.com': 2_000_000,
      'new.com': 1_060_000,
    })
  })

  it('replaces an existing bypass of the same host', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(10_000)
    await setBypass('a.com', 1)
    await setBypass('a.com', 30)
    expect(await readBypasses()).toEqual({ 'a.com': 10_000 + 30 * 60_000 })
  })
})

describe('recordVisit', () => {
  it('creates the statistics of a new host', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 12))
    await recordVisit('youtube.com')

    expect(mock.chrome.storage.local.data[PAUSE_STATS_KEY]).toEqual({
      'youtube.com': { today: 1, allTime: 1, lastDate: '2026-12-25' },
    })
  })

  it('counts several visits on the same day', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 12))
    await recordVisit('youtube.com')
    await recordVisit('youtube.com')

    expect(mock.chrome.storage.local.data[PAUSE_STATS_KEY]).toEqual({
      'youtube.com': { today: 2, allTime: 2, lastDate: '2026-12-25' },
    })
  })

  it('resets the daily counter on a new day and keeps the all-time counter', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 23, 59))
    await recordVisit('youtube.com')
    await recordVisit('youtube.com')

    vi.setSystemTime(new Date(2026, 11, 26, 0, 1))
    await recordVisit('youtube.com')

    expect(mock.chrome.storage.local.data[PAUSE_STATS_KEY]).toEqual({
      'youtube.com': { today: 1, allTime: 3, lastDate: '2026-12-26' },
    })
  })

  it('keeps the statistics of other hosts', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 12))
    await recordVisit('a.com')
    await recordVisit('b.com')

    const stats = mock.chrome.storage.local.data[PAUSE_STATS_KEY] as Record<string, unknown>
    expect(Object.keys(stats).sort()).toEqual(['a.com', 'b.com'])
  })
})

describe('incrementResisted', () => {
  it('starts at one and keeps counting', async () => {
    await incrementResisted()
    expect(mock.chrome.storage.local.data[PAUSE_RESISTED_KEY]).toBe(1)

    await incrementResisted()
    await incrementResisted()
    expect(mock.chrome.storage.local.data[PAUSE_RESISTED_KEY]).toBe(3)
  })
})
