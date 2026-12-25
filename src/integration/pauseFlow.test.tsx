import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PauseWebsites } from '../components/PauseWebsites/PauseWebsites'
import { FrictionPage } from '../friction/FrictionPage'
import { BYPASSES_KEY, PAUSE_SETTINGS_KEY } from '../lib/pauseStorage'
import { EXTENSION_ID, createChromeMock, type ChromeMock } from '../test/chromeMock'

/**
 * Integration of the three parts of "Pause Websites": the settings page, the service
 * worker (`background.ts`) and the friction page. They share one fake `chrome` whose
 * `runtime.sendMessage` is wired to the real service worker listener, so a message that
 * the friction page sends is handled by the real `handleAllow`.
 */

const WATCH_URL = 'https://www.youtube.com/watch?v=abc'
let mock: ChromeMock

async function startServiceWorker() {
  vi.resetModules()
  await import('../background')

  mock.chrome.runtime.sendMessage.mockImplementation(
    (message: unknown) =>
      new Promise((resolve) => {
        mock.messageListeners[0](message, { id: EXTENSION_ID }, resolve)
      }),
  )
}

/** What the browser does when the user opens `url`: the service worker may redirect it. */
async function openInTab(url: string, tabId = 1) {
  mock.chrome.tabs.update.mockClear()
  mock.navigationListeners[0]({ frameId: 0, tabId, url })
  // The handler only awaits the storage mock, so microtasks are enough. A timer
  // would never fire in the tests that use fake timers.
  for (let turn = 0; turn < 50; turn++) await Promise.resolve()

  const [, options] = (mock.chrome.tabs.update.mock.calls[0] ?? []) as unknown as [
    number,
    { url: string }?,
  ]
  return options?.url ?? null
}

function showFrictionPage(redirect: string) {
  const { search } = new URL(redirect)
  window.history.replaceState({}, '', `/friction.html${search}`)
  render(<FrictionPage />)
}

async function addSiteInSettings(site: string) {
  const view = render(<PauseWebsites addictions={[{ id: 'social-media', name: 'Social Media' }]} />)
  const field = screen.getByRole('textbox', { name: 'Website' })
  await waitFor(() => expect(field).toBeEnabled())
  await userEvent.type(field, site)
  await userEvent.click(screen.getByRole('button', { name: 'Add' }))
  await screen.findByText(new URL(`https://${site}`).hostname.replace(/^www\./, ''))
  view.unmount()
}

beforeEach(async () => {
  mock = createChromeMock()
  mock.install()
  window.localStorage.setItem(
    'focus-forge-addictions',
    JSON.stringify([{ id: 'social-media', name: 'Social Media' }]),
  )
  await startServiceWorker()
})

describe('from the list to the pause and back', () => {
  it('lets an unlisted website open and pauses a listed one', async () => {
    await addSiteInSettings('youtube.com')

    expect(await openInTab('https://example.com/')).toBeNull()
    expect(await openInTab(WATCH_URL)).toMatch(/^chrome-extension:\/\/.+\/friction\.html\?/)
  })

  it('shows the friction page for the redirected website', async () => {
    await addSiteInSettings('youtube.com')
    const redirect = (await openInTab(WATCH_URL))!

    showFrictionPage(redirect)

    expect(await screen.findByText('youtube.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continue in/ })).toBeDisabled()
  })

  it('unlocks the website after the wait and stops pausing it', async () => {
    await addSiteInSettings('youtube.com')
    const redirect = (await openInTab(WATCH_URL))!
    vi.useFakeTimers()
    showFrictionPage(redirect)
    await act(async () => {})

    await act(() => void vi.advanceTimersByTime(5000))
    await act(async () => screen.getByRole('button', { name: /Continue for 10 minutes/ }).click())

    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toEqual({
      'youtube.com': Date.now() + 10 * 60_000,
    })
    expect(await openInTab(WATCH_URL)).toBeNull()
    expect(await openInTab('https://m.youtube.com/')).toBeNull()
  })

  it('pauses the website again after the bypass has expired', async () => {
    await addSiteInSettings('youtube.com')
    const redirect = (await openInTab(WATCH_URL))!
    vi.useFakeTimers()
    showFrictionPage(redirect)
    await act(async () => {})
    await act(() => void vi.advanceTimersByTime(5000))
    await act(async () => screen.getByRole('button', { name: /Continue/ }).click())
    expect(await openInTab(WATCH_URL)).toBeNull()

    vi.setSystemTime(Date.now() + 10 * 60_000 + 1)

    expect(await openInTab(WATCH_URL)).not.toBeNull()
  })

  it('uses the times from the settings page for the wait and the bypass', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { waitSeconds: 10, bypassMinutes: 1 }
    await addSiteInSettings('youtube.com')
    const redirect = (await openInTab(WATCH_URL))!

    showFrictionPage(redirect)

    expect(await screen.findByText('00:10')).toBeInTheDocument()
  })

  it('does not pause anything while "Pause is on" is off', async () => {
    await addSiteInSettings('youtube.com')
    render(<PauseWebsites addictions={[]} />)
    await userEvent.click(await screen.findByRole('switch', { name: 'Pause websites' }))

    expect(await openInTab(WATCH_URL)).toBeNull()
  })

  it('stops pausing a website that was removed from the list', async () => {
    await addSiteInSettings('youtube.com')
    render(<PauseWebsites addictions={[]} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove youtube.com' }))

    expect(await openInTab(WATCH_URL)).toBeNull()
  })
})

describe('statistics shared between the pages', () => {
  it('counts a pause and a resisted urge on the settings page', async () => {
    await addSiteInSettings('youtube.com')
    const redirect = (await openInTab(WATCH_URL))!
    window.history.replaceState({}, '', `/friction.html${new URL(redirect).search}`)
    Object.defineProperty(window.history, 'length', { value: 4, configurable: true })
    vi.spyOn(window.history, 'back').mockImplementation(() => {})

    const friction = render(<FrictionPage />)
    await userEvent.click(await screen.findByRole('button', { name: /Go back/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Go back/ })).toBeDisabled())
    friction.unmount()

    render(<PauseWebsites addictions={[]} />)

    expect(await screen.findByText('1 today, 1 all-time')).toBeInTheDocument()
    expect(await screen.findByText(/You went back 1 time instead/)).toBeInTheDocument()
  })

  it('refuses to unlock a website that is not in the list', async () => {
    window.history.replaceState(
      {},
      '',
      `/friction.html?host=evil.com&url=${encodeURIComponent('https://evil.com/')}`,
    )
    vi.useFakeTimers()
    render(<FrictionPage />)
    await act(async () => {})
    await act(() => void vi.advanceTimersByTime(5000))

    await act(async () => screen.getByRole('button', { name: /Continue/ }).click())

    expect(screen.getByRole('alert')).toHaveTextContent('Could not unlock this website.')
    expect(mock.chrome.storage.session.data[BYPASSES_KEY]).toBeUndefined()
  })
})
