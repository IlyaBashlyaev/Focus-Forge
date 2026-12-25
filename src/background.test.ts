import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BYPASSES_KEY,
  PAUSE_SETTINGS_KEY,
  PAUSE_SITES_KEY,
} from './lib/pauseStorage'
import { EXTENSION_ID, createChromeMock, type ChromeMock } from './test/chromeMock'

let mock: ChromeMock

const YOUTUBE = { id: '1', hostname: 'youtube.com', addictionId: null }

/** Load the service worker fresh, so it registers its listeners on the current mock. */
async function loadServiceWorker() {
  vi.resetModules()
  await import('./background')
}

/** Fire `onBeforeNavigate` and wait until the asynchronous handler has finished. */
async function navigate(url: string, details: { frameId?: number; tabId?: number } = {}) {
  mock.navigationListeners[0]({ frameId: 0, tabId: 7, url, ...details })
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** `sender` is the sender object of the message; a web page has no `id`. */
function sendMessage(message: unknown, sender: { id?: string } = { id: EXTENSION_ID }) {
  const sendResponse = vi.fn()
  const keepOpen = mock.messageListeners[0](message, sender, sendResponse)
  return { sendResponse, keepOpen }
}

beforeEach(async () => {
  mock = createChromeMock()
  mock.install()
  await loadServiceWorker()
})

describe('listener registration', () => {
  it('registers both listeners at the top level, with a filter for http and https', () => {
    expect(mock.chrome.webNavigation.onBeforeNavigate.addListener).toHaveBeenCalledTimes(1)
    expect(mock.chrome.webNavigation.onBeforeNavigate.addListener).toHaveBeenCalledWith(
      expect.any(Function),
      { url: [{ schemes: ['http', 'https'] }] },
    )
    expect(mock.chrome.runtime.onMessage.addListener).toHaveBeenCalledTimes(1)
  })
})

describe('navigation to a listed website', () => {
  beforeEach(() => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [YOUTUBE]
  })

  it('redirects the tab to the friction page with `host` and `url`', async () => {
    await navigate('https://www.youtube.com/watch?v=1')

    expect(mock.chrome.tabs.update).toHaveBeenCalledTimes(1)
    const [tabId, options] = mock.chrome.tabs.update.mock.calls[0] as unknown as [
      number,
      { url: string },
    ]
    expect(tabId).toBe(7)

    const target = new URL(options.url)
    expect(`${target.protocol}//${target.host}${target.pathname}`).toBe(
      `chrome-extension://${EXTENSION_ID}/friction.html`,
    )
    expect(target.searchParams.get('host')).toBe('youtube.com')
    expect(target.searchParams.get('url')).toBe('https://www.youtube.com/watch?v=1')
  })

  it('redirects subdomains of a listed website', async () => {
    await navigate('https://m.youtube.com/')

    expect(mock.chrome.tabs.update).toHaveBeenCalledTimes(1)
  })

  it('does not redirect an unlisted website', async () => {
    await navigate('https://example.com/')

    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('does not redirect a look-alike host', async () => {
    await navigate('https://notyoutube.com/')

    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('ignores navigations of sub-frames', async () => {
    await navigate('https://youtube.com/embed/x', { frameId: 3 })

    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('does nothing while "Pause is on" is switched off', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { enabled: false }

    await navigate('https://youtube.com/')

    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('lets the navigation through while a bypass is active', async () => {
    mock.chrome.storage.session.data[BYPASSES_KEY] = { 'youtube.com': Date.now() + 60_000 }

    await navigate('https://youtube.com/')

    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('redirects again once the bypass has expired', async () => {
    mock.chrome.storage.session.data[BYPASSES_KEY] = { 'youtube.com': Date.now() - 1 }

    await navigate('https://youtube.com/')

    expect(mock.chrome.tabs.update).toHaveBeenCalledTimes(1)
  })

  it('does not throw when the tab has been closed in the meantime', async () => {
    mock.chrome.tabs.update.mockRejectedValueOnce(new Error('No tab with id: 7.'))

    await expect(navigate('https://youtube.com/')).resolves.toBeUndefined()
  })

  it('does not throw when storage is unavailable', async () => {
    mock.chrome.storage.local.get.mockRejectedValueOnce(new Error('storage unavailable'))

    await expect(navigate('https://youtube.com/')).resolves.toBeUndefined()
    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })
})

describe('the `ALLOW` message', () => {
  beforeEach(() => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [YOUTUBE]
  })

  async function allow(message: unknown) {
    const outcome = sendMessage(message)
    if (outcome.keepOpen) await vi.waitFor(() => expect(outcome.sendResponse).toHaveBeenCalled())
    return outcome
  }

  it('stores a bypass for a listed host and answers `ok`', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)

    const { sendResponse, keepOpen } = await allow({
      type: 'ALLOW',
      host: 'youtube.com',
      minutes: 10,
    })

    expect(keepOpen).toBe(true)
    expect(sendResponse).toHaveBeenCalledWith({ ok: true })
    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toEqual({
      'youtube.com': 1_000_000 + 10 * 60_000,
    })
  })

  it('refuses a host that is not in the list', async () => {
    const { sendResponse } = await allow({ type: 'ALLOW', host: 'evil.com', minutes: 10 })

    expect(sendResponse).toHaveBeenCalledWith({ ok: false })
    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toBeUndefined()
  })

  it.each([
    [0, 1],
    [-5, 1],
    [0.4, 1],
    [2.6, 3],
    [9999, 120],
  ])('clamps %s minutes to %s', async (minutes, expected) => {
    vi.spyOn(Date, 'now').mockReturnValue(0)

    await allow({ type: 'ALLOW', host: 'youtube.com', minutes })

    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toEqual({
      'youtube.com': expected * 60_000,
    })
  })

  it('ignores messages from other extensions and from web pages', () => {
    const message = { type: 'ALLOW', host: 'youtube.com', minutes: 5 }
    const other = sendMessage(message, { id: 'other-id' })
    const web = sendMessage(message, {})

    expect(other.keepOpen).toBe(false)
    expect(web.keepOpen).toBe(false)
    expect(other.sendResponse).not.toHaveBeenCalled()
    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toBeUndefined()
  })

  it.each([
    ['null', null],
    ['a string', 'ALLOW'],
    ['another type', { type: 'PING', host: 'youtube.com', minutes: 5 }],
    ['a missing host', { type: 'ALLOW', minutes: 5 }],
    ['a host that is not a string', { type: 'ALLOW', host: 5, minutes: 5 }],
    ['minutes as a string', { type: 'ALLOW', host: 'youtube.com', minutes: '5' }],
    ['minutes that are NaN', { type: 'ALLOW', host: 'youtube.com', minutes: NaN }],
    ['infinite minutes', { type: 'ALLOW', host: 'youtube.com', minutes: Infinity }],
  ])('ignores a malformed message: %s', (_label, message) => {
    const { keepOpen, sendResponse } = sendMessage(message)

    expect(keepOpen).toBe(false)
    expect(sendResponse).not.toHaveBeenCalled()
  })
})
