import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { localDateKey } from '../lib/host'
import {
  PAUSE_RESISTED_KEY,
  PAUSE_SETTINGS_KEY,
  PAUSE_SITES_KEY,
  PAUSE_STATS_KEY,
} from '../lib/pauseStorage'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'
import { FrictionPage } from './FrictionPage'

const TARGET = 'https://www.youtube.com/watch?v=abc'
let mock: ChromeMock

function open(host: string | null = 'youtube.com', url: string | null = TARGET) {
  const params = new URLSearchParams()
  if (host !== null) params.set('host', host)
  if (url !== null) params.set('url', url)
  window.history.replaceState({}, '', `/friction.html?${params}`)
}

/** Render with fake timers; the storage mock resolves through microtasks only. */
async function setup() {
  vi.useFakeTimers()
  render(<FrictionPage />)
  await act(async () => {})
}

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const goBack = () => screen.getByRole('button', { name: /Go back/ })
const proceed = () => screen.getByRole('button', { name: /Continue/ })

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
  mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
    { id: '1', hostname: 'youtube.com', addictionId: 'social-media' },
  ]
  window.localStorage.setItem(
    'focus-forge-addictions',
    JSON.stringify([{ id: 'social-media', name: 'Social Media' }]),
  )
  open()
})

describe('FrictionPage without a valid visit', () => {
  it.each([
    ['no parameters', null, null],
    ['no `url`', 'youtube.com', null],
    ['no `host`', null, TARGET],
    ['a `url` of another website', 'youtube.com', 'https://evil.com/'],
    ['a look-alike host', 'youtube.com', 'https://notyoutube.com/'],
    ['a `url` that is not http(s)', 'youtube.com', 'javascript:alert(1)'],
    ['a `url` that is not a URL', 'youtube.com', 'youtube'],
  ])('shows an explanation for %s and no countdown', async (_label, host, url) => {
    open(host, url)

    await setup()

    expect(screen.getByText(/needs a website from your pause list/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument()
  })

  it('does not count a visit', async () => {
    open(null, null)

    await setup()

    expect(mock.chrome.storage.local.data[PAUSE_STATS_KEY]).toBeUndefined()
  })
})

describe('FrictionPage with a valid visit', () => {
  it('shows the host and the linked addiction', async () => {
    await setup()

    expect(screen.getByText('Hold on a moment')).toBeInTheDocument()
    expect(screen.getByText('youtube.com')).toBeInTheDocument()
    expect(screen.getByText('Feeding: Social Media')).toBeInTheDocument()
  })

  it('shows no addiction badge when none is linked', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'youtube.com', addictionId: null },
    ]

    await setup()

    expect(screen.queryByText(/Feeding:/)).not.toBeInTheDocument()
  })

  it('accepts a subdomain of the host in `url`', async () => {
    open('youtube.com', 'https://m.youtube.com/watch')

    await setup()

    expect(screen.getByRole('button', { name: /Continue/ })).toBeInTheDocument()
  })

  it('counts the visit once', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 12))
    await setup()

    expect(mock.chrome.storage.local.data[PAUSE_STATS_KEY]).toEqual({
      'youtube.com': { today: 1, allTime: 1, lastDate: '2026-12-25' },
    })
  })

  it('shows the pause statistics of the host', async () => {
    mock.chrome.storage.local.data[PAUSE_STATS_KEY] = {
      'youtube.com': { today: 4, allTime: 12, lastDate: localDateKey() },
    }

    await setup()

    // The visit being shown is counted too: 5 today, 13 all-time.
    expect(screen.getByText(/times today/)).toHaveTextContent('Paused 5 times today (13 all-time).')
  })
})

describe('FrictionPage countdown', () => {
  it('starts with the configured waiting time and a locked "Continue"', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { waitSeconds: 10, bypassMinutes: 5 }

    await setup()

    expect(screen.getByText('00:10')).toBeInTheDocument()
    expect(proceed()).toBeDisabled()
    expect(proceed()).toHaveTextContent('Continue in 10 seconds')
  })

  it('uses the default of 5 seconds', async () => {
    await setup()

    expect(screen.getByText('00:05')).toBeInTheDocument()
  })

  it('counts down in real time', async () => {
    await setup()

    tick(2000)

    expect(screen.getByText('00:03')).toBeInTheDocument()
    expect(proceed()).toHaveTextContent('Continue in 3 seconds')
  })

  it('uses the singular for the last second', async () => {
    await setup()

    tick(4000)

    expect(proceed()).toHaveTextContent('Continue in 1 second')
  })

  it('unlocks "Continue" with the bypass time when the time is up', async () => {
    await setup()

    tick(5000)

    expect(screen.getByText('00:00')).toBeInTheDocument()
    expect(proceed()).toBeEnabled()
    expect(proceed()).toHaveTextContent('Continue for 10 minutes')
  })

  it('plays the finish sound when the time is up', async () => {
    const play = vi.spyOn(window.HTMLMediaElement.prototype, 'play')
    await setup()
    expect(play).not.toHaveBeenCalled()

    tick(5000)

    expect(play).toHaveBeenCalledTimes(1)
  })

  it('survives a blocked sound', async () => {
    vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockRejectedValue(
      new DOMException('blocked', 'NotAllowedError'),
    )
    await setup()

    tick(5000)
    await act(async () => {})

    expect(proceed()).toBeEnabled()
  })

  it('does not tick after finishing', async () => {
    const play = vi.spyOn(window.HTMLMediaElement.prototype, 'play')
    await setup()

    tick(60_000)

    expect(play).toHaveBeenCalledTimes(1)
    expect(screen.getByText('00:00')).toBeInTheDocument()
  })

  it('does not show the countdown while the settings are loading', () => {
    vi.useFakeTimers()
    mock.chrome.storage.local.get.mockReturnValue(new Promise(() => {}))

    render(<FrictionPage />)

    expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument()
  })
})

describe('FrictionPage ring', () => {
  /** Share of the ring that the line is heading for, read from the SVG. */
  function ringTarget() {
    const [, bar] = Array.from(document.querySelectorAll('circle'))
    const circumference = 2 * Math.PI * Number(bar.getAttribute('r'))
    return 1 - Number(bar.getAttribute('stroke-dashoffset')) / circumference
  }

  it('starts at the top, not one second ahead', async () => {
    await setup()

    // The first frames are drawn at the start position (0), whatever the target is.
    expect(screen.getByText('00:05')).toBeInTheDocument()
    expect(ringTarget()).toBeCloseTo(0)
  })

  it('then starts moving at once, toward the first second', async () => {
    await setup()

    tick(50)

    expect(screen.getByText('00:05')).toBeInTheDocument()
    expect(ringTarget()).toBeCloseTo(1 / 5)
  })

  it('always heads for the second that the digits will show next', async () => {
    await setup()

    tick(2000)

    expect(screen.getByText('00:03')).toBeInTheDocument()
    expect(ringTarget()).toBeCloseTo(3 / 5)
  })

  it('is full when the digits reach 00:00 and "Continue" unlocks', async () => {
    await setup()

    tick(4000)
    expect(ringTarget()).toBeCloseTo(1)
    expect(proceed()).toBeDisabled()

    tick(1000)
    expect(screen.getByText('00:00')).toBeInTheDocument()
    expect(proceed()).toBeEnabled()
    expect(ringTarget()).toBeCloseTo(1)
  })
})

describe('FrictionPage "Go back"', () => {
  function historyLength(length: number) {
    Object.defineProperty(window.history, 'length', { value: length, configurable: true })
  }

  it('counts the resisted urge and goes back in the history', async () => {
    historyLength(3)
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {})
    await setup()

    await act(async () => goBack().click())

    expect(mock.chrome.storage.local.data[PAUSE_RESISTED_KEY]).toBe(1)
    expect(back).toHaveBeenCalledTimes(1)
    expect(mock.chrome.tabs.remove).not.toHaveBeenCalled()
  })

  it('closes the tab when there is no history and other tabs are open', async () => {
    historyLength(1)
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1 }, { id: 2 }])
    mock.chrome.tabs.getCurrent.mockResolvedValue({ id: 2 })
    await setup()

    await act(async () => goBack().click())

    expect(mock.chrome.tabs.remove).toHaveBeenCalledWith(2)
    expect(mock.chrome.tabs.update).not.toHaveBeenCalled()
  })

  it('opens the new tab page when it is the only tab', async () => {
    historyLength(1)
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1 }])
    await setup()

    await act(async () => goBack().click())

    expect(mock.chrome.tabs.update).toHaveBeenCalledWith({ url: 'chrome://newtab' })
    expect(mock.chrome.tabs.remove).not.toHaveBeenCalled()
  })

  it('opens the new tab page when the current tab id is unknown', async () => {
    historyLength(1)
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1 }, { id: 2 }])
    mock.chrome.tabs.getCurrent.mockResolvedValue(undefined)
    await setup()

    await act(async () => goBack().click())

    expect(mock.chrome.tabs.update).toHaveBeenCalledWith({ url: 'chrome://newtab' })
  })

  it('disables both buttons while it works', async () => {
    historyLength(3)
    vi.spyOn(window.history, 'back').mockImplementation(() => {})
    await setup()
    tick(5000)

    await act(async () => goBack().click())

    expect(goBack()).toBeDisabled()
    expect(proceed()).toBeDisabled()
  })
})

describe('FrictionPage "Continue"', () => {
  // After an accepted `ALLOW` the page calls `location.replace(url)`. jsdom cannot
  // navigate (it prints "Not implemented: navigation") and `location.replace` cannot
  // be spied on, so the target URL is checked end to end in `e2e/pause-websites.spec.ts`.
  it('asks the service worker to allow the host for the configured minutes', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { bypassMinutes: 20 }
    mock.chrome.runtime.sendMessage.mockResolvedValue({ ok: true })
    await setup()
    tick(5000)

    await act(async () => proceed().click())

    expect(mock.chrome.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'ALLOW',
      host: 'youtube.com',
      minutes: 20,
    })
  })

  it('shows an error and unlocks the buttons when the service worker refuses', async () => {
    mock.chrome.runtime.sendMessage.mockResolvedValue({ ok: false })
    await setup()
    tick(5000)

    await act(async () => proceed().click())

    expect(screen.getByRole('alert')).toHaveTextContent('Could not unlock this website.')
    expect(proceed()).toBeEnabled()
    expect(goBack()).toBeEnabled()
  })

  it('shows the same error when there is no answer', async () => {
    mock.chrome.runtime.sendMessage.mockResolvedValue(undefined)
    await setup()
    tick(5000)

    await act(async () => proceed().click())

    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('does not unlock before the time is up', async () => {
    await setup()

    await act(async () => proceed().click())

    expect(mock.chrome.runtime.sendMessage).not.toHaveBeenCalled()
  })

  it('does not count a resisted urge', async () => {
    mock.chrome.runtime.sendMessage.mockResolvedValue({ ok: false })
    await setup()
    tick(5000)

    await act(async () => proceed().click())

    expect(mock.chrome.storage.local.data[PAUSE_RESISTED_KEY]).toBeUndefined()
  })
})

describe('FrictionPage theme', () => {
  it('toggles the dark theme', async () => {
    vi.useRealTimers()
    render(<FrictionPage />)
    await waitFor(() => expect(screen.getByText('Hold on a moment')).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Toggle color theme' }))

    expect(document.documentElement).toHaveClass('dark')
  })
})
