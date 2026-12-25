import type { Bypasses, PauseSettings, PauseSite, PauseStats } from '../types'
import { localDateKey } from './host'

export const PAUSE_SITES_KEY = 'focus-forge-pause-sites'
export const PAUSE_SETTINGS_KEY = 'focus-forge-pause-settings'
export const PAUSE_STATS_KEY = 'focus-forge-pause-stats'
export const PAUSE_RESISTED_KEY = 'focus-forge-pause-resisted'
export const BYPASSES_KEY = 'activeBypasses'

export const WAIT_OPTIONS = [5, 10, 20, 30] // seconds
export const BYPASS_OPTIONS = [1, 5, 10, 20, 30] // minutes

export const DEFAULT_PAUSE_SETTINGS: PauseSettings = {
  enabled: true,
  waitSeconds: 5,
  bypassMinutes: 10,
}

function nearest(options: number[], value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return options.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best,
  )
}

/** Merge stored settings with the defaults and snap the times to the allowed options. */
export function resolveSettings(stored: Partial<PauseSettings> | undefined): PauseSettings {
  const merged = { ...DEFAULT_PAUSE_SETTINGS, ...stored }
  return {
    enabled: merged.enabled !== false,
    waitSeconds: nearest(WAIT_OPTIONS, merged.waitSeconds, DEFAULT_PAUSE_SETTINGS.waitSeconds),
    bypassMinutes: nearest(
      BYPASS_OPTIONS,
      merged.bypassMinutes,
      DEFAULT_PAUSE_SETTINGS.bypassMinutes,
    ),
  }
}

async function readLocal<T>(key: string, fallback: T): Promise<T> {
  const stored = await chrome.storage.local.get(key)
  return key in stored ? (stored[key] as T) : fallback
}

export async function readSites(): Promise<PauseSite[]> {
  const sites = await readLocal<PauseSite[]>(PAUSE_SITES_KEY, [])
  return Array.isArray(sites) ? sites : []
}

export async function readSettings(): Promise<PauseSettings> {
  const stored = await readLocal<Partial<PauseSettings>>(PAUSE_SETTINGS_KEY, {})
  return resolveSettings(stored)
}

export async function readBypasses(): Promise<Bypasses> {
  const stored = await chrome.storage.session.get(BYPASSES_KEY)
  return (stored[BYPASSES_KEY] as Bypasses | undefined) ?? {}
}

/** Store a bypass for `hostname` and drop all expired ones. */
export async function setBypass(hostname: string, minutes: number): Promise<void> {
  const now = Date.now()
  const current = await readBypasses()
  const next: Bypasses = {}
  for (const [host, expiresAt] of Object.entries(current)) {
    if (expiresAt > now) next[host] = expiresAt
  }
  next[hostname] = now + minutes * 60_000
  await chrome.storage.session.set({ [BYPASSES_KEY]: next })
}

/** Count one pause screen for `hostname`; the daily counter resets at local midnight. */
export async function recordVisit(hostname: string): Promise<void> {
  const stats = await readLocal<PauseStats>(PAUSE_STATS_KEY, {})
  const today = localDateKey()
  const entry = stats[hostname]
  const todayCount = entry && entry.lastDate === today ? entry.today : 0
  stats[hostname] = {
    today: todayCount + 1,
    allTime: (entry?.allTime ?? 0) + 1,
    lastDate: today,
  }
  await chrome.storage.local.set({ [PAUSE_STATS_KEY]: stats })
}

export async function incrementResisted(): Promise<void> {
  const current = await readLocal<number>(PAUSE_RESISTED_KEY, 0)
  await chrome.storage.local.set({ [PAUSE_RESISTED_KEY]: current + 1 })
}
