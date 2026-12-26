import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  PAUSE_RESISTED_KEY,
  PAUSE_SETTINGS_KEY,
  PAUSE_SITES_KEY,
  PAUSE_STATS_KEY,
} from '../../lib/pauseStorage'
import { localDateKey } from '../../lib/host'
import { createChromeMock, type ChromeMock } from '../../test/chromeMock'
import type { Addiction } from '../../types'
import { PauseWebsites } from './PauseWebsites'

const ADDICTIONS: Addiction[] = [
  { id: 'social-media', name: 'Social Media' },
  { id: 'video-games', name: 'Video Games' },
]

let mock: ChromeMock

async function setup() {
  render(<PauseWebsites addictions={ADDICTIONS} />)
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Website' })).toBeEnabled())
}

const stored = (key: string) => mock.chrome.storage.local.data[key]

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
})

describe('PauseWebsites empty state', () => {
  it('shows a hint once the storage has loaded', async () => {
    await setup()

    expect(screen.getByText(/No websites yet/)).toBeInTheDocument()
  })

  it('keeps the form disabled until the storage has loaded', () => {
    render(<PauseWebsites addictions={ADDICTIONS} />)

    expect(screen.getByRole('textbox', { name: 'Website' })).toBeDisabled()
    expect(screen.queryByText(/No websites yet/)).not.toBeInTheDocument()
  })
})

describe('PauseWebsites count', () => {
  it('shows "0 websites" for an empty list once the storage has loaded', async () => {
    await setup()

    expect(screen.getByText('0 websites')).toBeInTheDocument()
  })

  it('shows nothing before the storage has loaded, so that it never flashes "0 websites"', () => {
    render(<PauseWebsites addictions={ADDICTIONS} />)

    expect(screen.queryByText(/\d+ websites?$/)).not.toBeInTheDocument()
  })

  it('uses the singular for one website and counts the stored ones', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'a.com', addictionId: null },
    ]
    await setup()
    expect(await screen.findByText('1 website')).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: 'Website' }), 'b.com')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByText('2 websites')).toBeInTheDocument()
  })

  it('goes down when a website is removed', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'a.com', addictionId: null },
      { id: '2', hostname: 'b.com', addictionId: null },
    ]
    await setup()
    expect(await screen.findByText('2 websites')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove a.com' }))

    expect(screen.getByText('1 website')).toBeInTheDocument()
  })

  it('is above the list and announced politely', async () => {
    await setup()

    const count = screen.getByText('0 websites')
    expect(count).toHaveAttribute('aria-live', 'polite')
    expect(count.compareDocumentPosition(screen.getByRole('list')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('PauseWebsites list', () => {
  it('adds a website, stores it and hides the hint', async () => {
    await setup()

    await userEvent.type(screen.getByRole('textbox', { name: 'Website' }), 'https://www.YouTube.com/x')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByText('youtube.com')).toBeInTheDocument()
    expect(screen.queryByText(/No websites yet/)).not.toBeInTheDocument()
    expect(stored(PAUSE_SITES_KEY)).toEqual([
      expect.objectContaining({ hostname: 'youtube.com', addictionId: null }),
    ])
  })

  it('shows an error for a duplicate', async () => {
    await setup()
    const field = screen.getByRole('textbox', { name: 'Website' })

    await userEvent.type(field, 'youtube.com')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    await userEvent.type(field, 'youtube.com')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('already in the list')
    expect(stored(PAUSE_SITES_KEY)).toHaveLength(1)
  })

  it('changes the addiction of a website and stores it', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'steam.com', addictionId: null },
    ]
    await setup()

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Addiction for steam.com' }),
      'video-games',
    )

    expect(stored(PAUSE_SITES_KEY)).toEqual([
      { id: '1', hostname: 'steam.com', addictionId: 'video-games' },
    ])
  })

  it('removes a website', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'steam.com', addictionId: null },
      { id: '2', hostname: 'reddit.com', addictionId: null },
    ]
    await setup()

    await userEvent.click(await screen.findByRole('button', { name: 'Remove steam.com' }))

    expect(screen.queryByText('steam.com')).not.toBeInTheDocument()
    expect(screen.getByText('reddit.com')).toBeInTheDocument()
    expect(stored(PAUSE_SITES_KEY)).toHaveLength(1)
  })

  it('shows the statistics of each website', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'steam.com', addictionId: null },
    ]
    mock.chrome.storage.local.data[PAUSE_STATS_KEY] = {
      'steam.com': { today: 2, allTime: 9, lastDate: localDateKey() },
    }
    await setup()

    expect(await screen.findByText('2 today, 9 all-time')).toBeInTheDocument()
  })
})

describe('PauseWebsites order', () => {
  const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)

  beforeEach(() => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'a.com', addictionId: null },
      { id: '2', hostname: 'b.com', addictionId: null },
      { id: '3', hostname: 'c.com', addictionId: null },
    ]
  })

  it('lists the websites in the stored order', async () => {
    await setup()

    await screen.findByText('a.com')
    expect(rows().map((text) => text?.slice(0, 5))).toEqual(['a.com', 'b.com', 'c.com'])
  })

  it('moves a website with its handle and stores the new order', async () => {
    await setup()
    await screen.findByText('a.com')

    screen.getByRole('button', { name: 'Reorder a.com' }).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')

    await waitFor(() =>
      expect((stored(PAUSE_SITES_KEY) as { hostname: string }[]).map((site) => site.hostname)).toEqual([
        'b.com',
        'c.com',
        'a.com',
      ]),
    )
    expect(rows().map((text) => text?.slice(0, 5))).toEqual(['b.com', 'c.com', 'a.com'])
  })

  it('follows an order that another page has stored', async () => {
    await setup()
    await screen.findByText('a.com')

    await mock.chrome.storage.local.set({
      [PAUSE_SITES_KEY]: [
        { id: '3', hostname: 'c.com', addictionId: null },
        { id: '1', hostname: 'a.com', addictionId: null },
      ],
    })

    await waitFor(() => expect(rows().map((text) => text?.slice(0, 5))).toEqual(['c.com', 'a.com']))
  })
})

describe('PauseWebsites settings', () => {
  it('shows the defaults: on, 5 s and 10 min', async () => {
    await setup()

    expect(screen.getByRole('switch', { name: 'Pause websites' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByLabelText('Wait before continuing')).toHaveValue('5')
    expect(screen.getByLabelText('Site stays open for')).toHaveValue('10')
  })

  it('stores a changed waiting time and switch', async () => {
    await setup()

    await userEvent.selectOptions(screen.getByLabelText('Wait before continuing'), '20')
    await userEvent.click(screen.getByRole('switch', { name: 'Pause websites' }))

    expect(stored(PAUSE_SETTINGS_KEY)).toEqual({ enabled: false, waitSeconds: 20, bypassMinutes: 10 })
  })

  it('snaps an unsupported stored value to the nearest option', async () => {
    mock.chrome.storage.local.data[PAUSE_SETTINGS_KEY] = { waitSeconds: 1, bypassMinutes: 10 }
    await setup()

    await waitFor(() => expect(screen.getByLabelText('Wait before continuing')).toHaveValue('5'))
  })
})

describe('PauseWebsites counter', () => {
  it('uses the plural for zero and several, and the singular for one', async () => {
    await setup()
    const text = () => screen.getByText(/You went back/)
    expect(text()).toHaveTextContent('You went back 0 times instead of continuing.')

    await mock.chrome.storage.local.set({ [PAUSE_RESISTED_KEY]: 1 })
    await waitFor(() => expect(text()).toHaveTextContent('You went back 1 time instead'))

    await mock.chrome.storage.local.set({ [PAUSE_RESISTED_KEY]: 4 })
    await waitFor(() => expect(text()).toHaveTextContent('You went back 4 times instead'))
  })

  it('updates the list when another page changes the storage', async () => {
    await setup()

    await mock.chrome.storage.local.set({
      [PAUSE_SITES_KEY]: [{ id: '9', hostname: 'news.com', addictionId: null }],
    })

    const row = await screen.findByText('news.com')
    expect(within(row.closest('li')!).getByText('0 today, 0 all-time')).toBeInTheDocument()
  })
})
