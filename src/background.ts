import { isBypassActive, matchSite } from './lib/host'
import { readBypasses, readSettings, readSites, setBypass } from './lib/pauseStorage'
import type { AllowMessage } from './types'

// Both listeners are registered synchronously at the top level, so an event
// that wakes the idle service worker is not missed.

chrome.webNavigation.onBeforeNavigate.addListener(
  (details) => {
    void handleNavigation(details)
  },
  { url: [{ schemes: ['http', 'https'] }] },
)

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !isAllowMessage(message)) return false

  void handleAllow(message).then(sendResponse)
  return true
})

async function handleNavigation(details: chrome.webNavigation.WebNavigationBaseCallbackDetails) {
  if (details.frameId !== 0) return

  try {
    const settings = await readSettings()
    if (!settings.enabled) return

    const site = matchSite(details.url, await readSites())
    if (!site) return

    if (isBypassActive(await readBypasses(), site.hostname)) return

    const target = new URL(chrome.runtime.getURL('friction.html'))
    target.searchParams.set('host', site.hostname)
    target.searchParams.set('url', details.url)
    await chrome.tabs.update(details.tabId, { url: target.toString() })
  } catch {
    // The tab was closed or storage was unavailable; let the navigation continue.
  }
}

async function handleAllow(message: AllowMessage): Promise<{ ok: boolean }> {
  const sites = await readSites()
  if (!sites.some((site) => site.hostname === message.host)) return { ok: false }

  const minutes = Math.min(120, Math.max(1, Math.round(message.minutes)))
  await setBypass(message.host, minutes)
  return { ok: true }
}

function isAllowMessage(message: unknown): message is AllowMessage {
  if (typeof message !== 'object' || message === null) return false
  const candidate = message as Partial<AllowMessage>
  return (
    candidate.type === 'ALLOW' &&
    typeof candidate.host === 'string' &&
    typeof candidate.minutes === 'number' &&
    Number.isFinite(candidate.minutes)
  )
}
