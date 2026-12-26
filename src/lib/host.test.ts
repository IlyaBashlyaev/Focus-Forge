import { describe, expect, it } from 'vitest'
import {
  hostOf,
  isBypassActive,
  isSameOrSubdomain,
  localDateKey,
  localTimeKey,
  matchSite,
  normalizeHost,
} from './host'

describe('normalizeHost', () => {
  it.each([
    ['youtube.com', 'youtube.com'],
    ['  YouTube.COM  ', 'youtube.com'],
    ['www.youtube.com', 'youtube.com'],
    ['HTTPS://www.YouTube.com/watch?v=1', 'youtube.com'],
    ['http://m.facebook.com:8080/path#hash', 'm.facebook.com'],
    ['reddit.com/r/programming', 'reddit.com'],
    ['a-b.example.co.uk', 'a-b.example.co.uk'],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeHost(input)).toBe(expected)
  })

  it.each([
    [''],
    ['   '],
    ['localhost'],
    ['not a host'],
    ['192.168.0.1'],
    ['ftp://example.com'],
    ['chrome://extensions'],
    ['example..com'],
    ['http://'],
    ['exa_mple.com'],
  ])('rejects %j', (input) => {
    expect(normalizeHost(input)).toBeNull()
  })
})

describe('hostOf', () => {
  it('returns the cleaned hostname of http and https URLs', () => {
    expect(hostOf('https://www.Example.com/a?b=c')).toBe('example.com')
    expect(hostOf('http://sub.example.com:3000/')).toBe('sub.example.com')
  })

  it('returns null for other schemes and for invalid URLs', () => {
    expect(hostOf('chrome://newtab')).toBeNull()
    expect(hostOf('file:///tmp/a.html')).toBeNull()
    expect(hostOf('example.com')).toBeNull()
    expect(hostOf('')).toBeNull()
  })
})

describe('isSameOrSubdomain', () => {
  it('accepts the entry itself and its subdomains', () => {
    expect(isSameOrSubdomain('youtube.com', 'youtube.com')).toBe(true)
    expect(isSameOrSubdomain('m.youtube.com', 'youtube.com')).toBe(true)
    expect(isSameOrSubdomain('a.b.youtube.com', 'youtube.com')).toBe(true)
  })

  it('rejects look-alike and parent hosts', () => {
    expect(isSameOrSubdomain('notyoutube.com', 'youtube.com')).toBe(false)
    expect(isSameOrSubdomain('youtube.com.evil.io', 'youtube.com')).toBe(false)
    expect(isSameOrSubdomain('youtube.com', 'm.youtube.com')).toBe(false)
  })
})

describe('matchSite', () => {
  const sites = [
    { id: '1', hostname: 'youtube.com' },
    { id: '2', hostname: 'reddit.com' },
  ]

  it('finds the entry for the host and for its subdomains', () => {
    expect(matchSite('https://www.youtube.com/watch?v=1', sites)).toBe(sites[0])
    expect(matchSite('https://old.reddit.com/r/x', sites)).toBe(sites[1])
  })

  it('returns null for unlisted hosts, other schemes and an empty list', () => {
    expect(matchSite('https://example.com', sites)).toBeNull()
    expect(matchSite('chrome://youtube.com', sites)).toBeNull()
    expect(matchSite('https://youtube.com', [])).toBeNull()
  })
})

describe('isBypassActive', () => {
  it('is true only while the expiry lies in the future', () => {
    const bypasses = { 'youtube.com': 2_000 }
    expect(isBypassActive(bypasses, 'youtube.com', 1_999)).toBe(true)
    expect(isBypassActive(bypasses, 'youtube.com', 2_000)).toBe(false)
    expect(isBypassActive(bypasses, 'youtube.com', 3_000)).toBe(false)
  })

  it('is false for an unknown host and for a non-numeric expiry', () => {
    expect(isBypassActive({}, 'youtube.com', 0)).toBe(false)
    expect(isBypassActive({ 'youtube.com': 'soon' as unknown as number }, 'youtube.com', 0)).toBe(
      false,
    )
  })

  it('uses the current time by default', () => {
    expect(isBypassActive({ 'a.com': Date.now() + 60_000 }, 'a.com')).toBe(true)
    expect(isBypassActive({ 'a.com': Date.now() - 1 }, 'a.com')).toBe(false)
  })
})

describe('localTimeKey', () => {
  it('formats hours, minutes and seconds with zero padding', () => {
    expect(localTimeKey(new Date(2026, 0, 5, 9, 5, 7))).toBe('090507')
    expect(localTimeKey(new Date(2026, 0, 5, 0, 0, 0))).toBe('000000')
  })

  it('uses a 24 hour clock', () => {
    expect(localTimeKey(new Date(2026, 0, 5, 13, 45, 30))).toBe('134530')
    expect(localTimeKey(new Date(2026, 0, 5, 23, 59, 59))).toBe('235959')
  })

  it('uses local time, not UTC', () => {
    const date = new Date(2026, 5, 30, 18, 30, 15)

    expect(localTimeKey(date)).toBe('183015')
    expect(localTimeKey(date)).not.toBe(
      `${date.getUTCHours()}${date.getUTCMinutes()}${date.getUTCSeconds()}`.padStart(6, '0'),
    )
  })

  it('defaults to now', () => {
    expect(localTimeKey()).toMatch(/^\d{6}$/)
  })
})

describe('localDateKey', () => {
  it('formats the local date with zero padding', () => {
    expect(localDateKey(new Date(2026, 0, 5, 10))).toBe('2026-01-05')
    expect(localDateKey(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25')
  })

  it('uses local time, not UTC', () => {
    const lateEvening = new Date(2026, 5, 30, 23, 30)
    expect(localDateKey(lateEvening)).toBe('2026-06-30')
  })

  it('defaults to today', () => {
    expect(localDateKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
