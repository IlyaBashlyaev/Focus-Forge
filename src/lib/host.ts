import type { Bypasses } from '../types'

const HOSTNAME_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

/** Lower-case a hostname and remove a leading `www.`. */
function cleanHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '')
}

/**
 * Turn user input such as `HTTPS://www.YouTube.com/watch?v=1` into `youtube.com`.
 * Returns `null` if the input is not a usable hostname.
 */
export function normalizeHost(input: string): string | null {
  const trimmed = input.trim().toLowerCase()
  if (!trimmed) return null

  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    const host = cleanHost(url.hostname)
    if (!HOSTNAME_PATTERN.test(host)) return null
    // The last label (TLD) must contain a letter, which rejects IP addresses.
    if (!/[a-z]/.test(host.slice(host.lastIndexOf('.') + 1))) return null
    return host
  } catch {
    return null
  }
}

/** The cleaned hostname of an `http` or `https` URL, or `null` for anything else. */
export function hostOf(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return cleanHost(parsed.hostname)
  } catch {
    return null
  }
}

/** True if `host` is `entry` itself or one of its subdomains. */
export function isSameOrSubdomain(host: string, entry: string): boolean {
  return host === entry || host.endsWith(`.${entry}`)
}

/** Find the list entry a URL belongs to. Plain string comparison, no regular expressions. */
export function matchSite<T extends { hostname: string }>(url: string, sites: T[]): T | null {
  const host = hostOf(url)
  if (!host) return null
  return sites.find((site) => isSameOrSubdomain(host, site.hostname)) ?? null
}

export function isBypassActive(bypasses: Bypasses, hostname: string, now = Date.now()): boolean {
  const expiresAt = bypasses[hostname]
  return typeof expiresAt === 'number' && expiresAt > now
}

/** `YYYY-MM-DD` in local time (not UTC). */
export function localDateKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** `HHMMSS` in local time (not UTC), on a 24 hour clock. */
export function localTimeKey(date = new Date()): string {
  const part = (value: number) => String(value).padStart(2, '0')
  return `${part(date.getHours())}${part(date.getMinutes())}${part(date.getSeconds())}`
}
