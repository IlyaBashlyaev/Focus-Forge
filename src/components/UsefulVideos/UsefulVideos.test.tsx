import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UsefulVideos } from './UsefulVideos'

const VIDEOS = [
  // The first link carries a tracking parameter, which the embed URL must not copy.
  { name: 'First video', link: 'https://open.spotify.com/track/AAA111?si=tracking' },
  { name: 'Second video', link: 'https://open.spotify.com/track/BBB222' },
]

function mockFetch(result: 'ok' | 'network-error' | 'invalid-json') {
  const fetchMock = vi.fn(async () => {
    if (result === 'network-error') throw new TypeError('Failed to fetch')
    return {
      json: async () => {
        if (result === 'invalid-json') throw new SyntaxError('Unexpected token')
        return VIDEOS
      },
    } as Response
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function setup() {
  render(<UsefulVideos />)
  await screen.findByText('First video')
}

const toggle = () => screen.getByRole('switch')

beforeEach(() => {
  mockFetch('ok')
})

describe('UsefulVideos loading', () => {
  it('requests `/json/videos.json` and lists the videos', async () => {
    const fetchMock = mockFetch('ok')
    await setup()

    expect(fetchMock).toHaveBeenCalledWith('/json/videos.json')
    expect(screen.getByText('Second video')).toBeInTheDocument()
  })

  it('shows an error when the request fails', async () => {
    mockFetch('network-error')
    render(<UsefulVideos />)

    expect(await screen.findByText('Could not load the video list.')).toBeInTheDocument()
  })

  it('shows an error when the response is not valid JSON', async () => {
    mockFetch('invalid-json')
    render(<UsefulVideos />)

    expect(await screen.findByText('Could not load the video list.')).toBeInTheDocument()
  })
})

describe('UsefulVideos consent', () => {
  it('is off by default', async () => {
    await setup()

    expect(toggle()).toHaveAttribute('aria-checked', 'false')
  })

  it('names Spotify and says what Spotify may receive', async () => {
    await setup()

    expect(screen.getByText('Allow Focus Forge to load the Spotify content')).toBeInTheDocument()
    expect(
      screen.getByText('Spotify may receive your IP address and set cookies when the player loads.'),
    ).toBeInTheDocument()
  })

  it('writes nothing to `localStorage` until the user decides', async () => {
    await setup()

    expect(window.localStorage.getItem('focus-forge-spotify-consent')).toBeNull()
  })

  it('starts on when the consent was stored earlier', async () => {
    window.localStorage.setItem('focus-forge-spotify-consent', 'true')
    await setup()

    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'true'))
  })

  it('does not take over a consent that was given for YouTube', async () => {
    window.localStorage.setItem('focus-forge-youtube-consent', 'true')
    await setup()

    expect(toggle()).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(screen.getByRole('button', { name: /First video/ }))
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('stores the consent and removes it again', async () => {
    await setup()

    await userEvent.click(toggle())
    expect(toggle()).toHaveAttribute('aria-checked', 'true')
    expect(window.localStorage.getItem('focus-forge-spotify-consent')).toBe('true')

    await userEvent.click(toggle())
    expect(window.localStorage.getItem('focus-forge-spotify-consent')).toBe('false')
  })
})

describe('UsefulVideos expanding', () => {
  it('shows a notice instead of the player while Spotify is blocked', async () => {
    await setup()

    await userEvent.click(screen.getByRole('button', { name: /First video/ }))

    expect(
      screen.getByText('Spotify is blocked. Enable the toggle below to load the content.'),
    ).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('embeds the Spotify player once Spotify is allowed, without the tracking parameter', async () => {
    await setup()
    await userEvent.click(toggle())

    await userEvent.click(screen.getByRole('button', { name: /First video/ }))

    expect(screen.getByTitle('First video')).toHaveAttribute(
      'src',
      'https://open.spotify.com/embed/track/AAA111',
    )
  })

  it('marks the open row with `aria-expanded` and closes it on a second click', async () => {
    await setup()
    const row = screen.getByRole('button', { name: /First video/ })

    await userEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps only one video open at a time', async () => {
    await setup()
    await userEvent.click(toggle())

    await userEvent.click(screen.getByRole('button', { name: /First video/ }))
    await userEvent.click(screen.getByRole('button', { name: /Second video/ }))

    expect(screen.queryByTitle('First video')).not.toBeInTheDocument()
    expect(screen.getByTitle('Second video')).toBeInTheDocument()
  })

  it('closes the open video when the consent is withdrawn', async () => {
    await setup()
    await userEvent.click(toggle())
    await userEvent.click(screen.getByRole('button', { name: /First video/ }))
    expect(screen.getByTitle('First video')).toBeInTheDocument()

    await userEvent.click(toggle())

    expect(screen.queryByTitle('First video')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /First video/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
})
