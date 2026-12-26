import { isSameOrSubdomain, normalizeHost } from '../lib/host'
import { PAUSE_SITES_KEY } from '../lib/pauseStorage'
import { moveItem } from '../lib/reorder'
import type { PauseSite } from '../types'
import { useChromeStorage } from './useChromeStorage'

export type AddSiteResult = { ok: true } | { ok: false; error: string }

export function usePauseSites() {
  const [sites, setSites, ready] = useChromeStorage<PauseSite[]>(PAUSE_SITES_KEY, [])

  const addSite = (input: string, addictionId: string | null): AddSiteResult => {
    const hostname = normalizeHost(input)
    if (!hostname) {
      return { ok: false, error: 'Enter a valid website, e.g. youtube.com' }
    }

    const covering = sites.find((site) => isSameOrSubdomain(hostname, site.hostname))
    if (covering) {
      return {
        ok: false,
        error:
          covering.hostname === hostname
            ? 'This website is already in the list.'
            : `Already covered by ${covering.hostname}.`,
      }
    }

    setSites((current) => [...current, { id: crypto.randomUUID(), hostname, addictionId }])
    return { ok: true }
  }

  const changeAddiction = (id: string, addictionId: string | null) => {
    setSites((current) =>
      current.map((site) => (site.id === id ? { ...site, addictionId } : site)),
    )
  }

  const removeSite = (id: string) => {
    setSites((current) => current.filter((site) => site.id !== id))
  }

  /** Move the website at `from` to the place `to`. The order is the order of the stored list. */
  const moveSite = (from: number, to: number) => {
    setSites((current) => moveItem(current, from, to))
  }

  return { sites, ready, addSite, changeAddiction, removeSite, moveSite }
}
