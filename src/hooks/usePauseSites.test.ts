import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { PAUSE_SITES_KEY } from '../lib/pauseStorage'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'
import type { AddSiteResult } from './usePauseSites'
import { usePauseSites } from './usePauseSites'

let mock: ChromeMock

async function setup() {
  const view = renderHook(() => usePauseSites())
  await waitFor(() => expect(view.result.current.ready).toBe(true))
  return view
}

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
})

describe('usePauseSites', () => {
  it('starts with an empty list and becomes ready', async () => {
    const { result } = await setup()

    expect(result.current.sites).toEqual([])
  })

  it('adds a normalized site and stores it', async () => {
    const { result } = await setup()

    let outcome!: AddSiteResult
    act(() => {
      outcome = result.current.addSite('HTTPS://www.YouTube.com/watch', 'social-media')
    })

    expect(outcome).toEqual({ ok: true })
    expect(result.current.sites).toHaveLength(1)
    expect(result.current.sites[0]).toMatchObject({
      hostname: 'youtube.com',
      addictionId: 'social-media',
    })
    expect(result.current.sites[0].id).toBeTruthy()
    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toEqual(result.current.sites)
  })

  it('rejects invalid input with a message', async () => {
    const { result } = await setup()

    let outcome!: AddSiteResult
    act(() => {
      outcome = result.current.addSite('not a website', null)
    })

    expect(outcome).toEqual({ ok: false, error: 'Enter a valid website, e.g. youtube.com' })
    expect(result.current.sites).toEqual([])
  })

  it('rejects a duplicate', async () => {
    const { result } = await setup()
    act(() => void result.current.addSite('youtube.com', null))

    let outcome!: AddSiteResult
    act(() => {
      outcome = result.current.addSite('www.youtube.com', null)
    })

    expect(outcome).toEqual({ ok: false, error: 'This website is already in the list.' })
    expect(result.current.sites).toHaveLength(1)
  })

  it('rejects a subdomain that a listed parent already covers', async () => {
    const { result } = await setup()
    act(() => void result.current.addSite('youtube.com', null))

    let outcome!: AddSiteResult
    act(() => {
      outcome = result.current.addSite('music.youtube.com', null)
    })

    expect(outcome).toEqual({ ok: false, error: 'Already covered by youtube.com.' })
  })

  it('allows a parent of an already listed subdomain', async () => {
    const { result } = await setup()
    act(() => void result.current.addSite('music.youtube.com', null))

    act(() => void result.current.addSite('youtube.com', null))

    expect(result.current.sites.map((site) => site.hostname)).toEqual([
      'music.youtube.com',
      'youtube.com',
    ])
  })

  it('changes the addiction of one site only', async () => {
    const { result } = await setup()
    act(() => void result.current.addSite('a.com', null))
    act(() => void result.current.addSite('b.com', null))
    const [first, second] = result.current.sites

    act(() => result.current.changeAddiction(first.id, 'video-games'))

    expect(result.current.sites[0].addictionId).toBe('video-games')
    expect(result.current.sites[1]).toEqual(second)

    act(() => result.current.changeAddiction(first.id, null))
    expect(result.current.sites[0].addictionId).toBeNull()
  })

  it('removes a site by id', async () => {
    const { result } = await setup()
    act(() => void result.current.addSite('a.com', null))
    act(() => void result.current.addSite('b.com', null))
    const [first] = result.current.sites

    act(() => result.current.removeSite(first.id))

    expect(result.current.sites.map((site) => site.hostname)).toEqual(['b.com'])
    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toHaveLength(1)
  })

  it('loads sites that were stored earlier', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'reddit.com', addictionId: null },
    ]

    const { result } = await setup()

    expect(result.current.sites).toEqual([{ id: '1', hostname: 'reddit.com', addictionId: null }])
  })
})
