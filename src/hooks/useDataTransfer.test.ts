import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as download from '../lib/download'
import { PAUSE_SITES_KEY } from '../lib/pauseStorage'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'
import type { Addiction } from '../types'
import { useDataTransfer } from './useDataTransfer'

const ADDICTIONS: Addiction[] = [
  { id: 'social', name: 'Social Media' },
  { id: 'games', name: 'Video Games' },
]

let mock: ChromeMock
let downloadFile: ReturnType<typeof vi.spyOn>

function setup(addictions: Addiction[] = ADDICTIONS) {
  const replaceAddictions = vi.fn()
  const view = renderHook(() => useDataTransfer(addictions, replaceAddictions))
  return { ...view, replaceAddictions }
}

const csvFile = (text: string, name = 'data.csv') => new File([text], name, { type: 'text/csv' })

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
  downloadFile = vi.spyOn(download, 'downloadTextFile').mockImplementation(() => {})
})

describe('useDataTransfer export', () => {
  it('starts without a message', () => {
    expect(setup().result.current.message).toBeNull()
  })

  it('downloads the websites with their addictions, then the addictions without a website', async () => {
    vi.setSystemTime(new Date(2026, 11, 26, 9, 5, 7))
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'youtube.com', addictionId: 'social' },
    ]
    const { result } = setup()

    await act(() => result.current.exportCsv())

    expect(downloadFile).toHaveBeenCalledWith(
      'focus-forge-data-2026-12-26-090507.csv',
      'domain,addiction\r\nyoutube.com,Social Media\r\n,Video Games\r\n',
    )
    expect(result.current.message).toEqual({
      kind: 'success',
      text: 'Exported 2 rows to focus-forge-data-2026-12-26-090507.csv.',
    })
  })

  it('names the file with the local date and time on a 24 hour clock', async () => {
    vi.setSystemTime(new Date(2026, 0, 2, 23, 59, 58))
    const { result } = setup()

    await act(() => result.current.exportCsv())

    expect(downloadFile.mock.calls[0][0]).toBe('focus-forge-data-2026-01-02-235958.csv')
  })

  it('does not mix two days when the export runs at midnight', async () => {
    vi.setSystemTime(new Date(2026, 0, 2, 0, 0, 0))
    const { result } = setup()

    await act(() => result.current.exportCsv())

    expect(downloadFile.mock.calls[0][0]).toBe('focus-forge-data-2026-01-02-000000.csv')
  })

  it('uses the singular for one row', async () => {
    const { result } = setup([{ id: 'x', name: 'Snacking' }])

    await act(() => result.current.exportCsv())

    expect(result.current.message?.text).toMatch(/^Exported 1 row to /)
  })

  it('downloads nothing when there is nothing to export', async () => {
    const { result } = setup([])

    await act(() => result.current.exportCsv())

    expect(downloadFile).not.toHaveBeenCalled()
    expect(result.current.message).toEqual({ kind: 'error', text: 'There is nothing to export yet.' })
  })

  it('reports an error when the storage cannot be read', async () => {
    mock.chrome.storage.local.get.mockRejectedValueOnce(new Error('storage unavailable'))
    const { result } = setup()

    await act(() => result.current.exportCsv())

    expect(downloadFile).not.toHaveBeenCalled()
    expect(result.current.message).toEqual({
      kind: 'error',
      text: 'The export failed. Please try again.',
    })
  })
})

describe('useDataTransfer import', () => {
  it('adds the addictions and the websites and says what it did', async () => {
    const { result, replaceAddictions } = setup()

    await act(() =>
      result.current.importFile(
        csvFile('domain,addiction\nhttps://www.reddit.com/r/all,Social Media\ntiktok.com,Doomscrolling\n'),
      ),
    )

    const merged = replaceAddictions.mock.calls[0][0] as Addiction[]
    expect(merged.map((addiction) => addiction.name)).toEqual([
      'Social Media',
      'Video Games',
      'Doomscrolling',
    ])
    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toEqual([
      expect.objectContaining({ hostname: 'reddit.com', addictionId: 'social' }),
      expect.objectContaining({ hostname: 'tiktok.com', addictionId: merged[2].id }),
    ])
    expect(result.current.message).toEqual({
      kind: 'success',
      text: 'Imported 1 addiction and 2 websites.',
    })
  })

  it('keeps the websites that are in the list already', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: 'old', hostname: 'youtube.com', addictionId: null },
    ]
    const { result } = setup()

    await act(() =>
      result.current.importFile(csvFile('domain,addiction\nyoutube.com,\nsteam.com,Video Games\n')),
    )

    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toEqual([
      { id: 'old', hostname: 'youtube.com', addictionId: null },
      expect.objectContaining({ hostname: 'steam.com', addictionId: 'games' }),
    ])
    expect(result.current.message?.text).toBe(
      'Imported 0 addictions and 1 website. Skipped: 1 already in the list.',
    )
  })

  it('changes nothing and shows the reason for a file with wrong columns', async () => {
    const { result, replaceAddictions } = setup()

    await act(() => result.current.importFile(csvFile('domain,addiction,note\na.com,x,y\n')))

    expect(replaceAddictions).not.toHaveBeenCalled()
    expect(mock.chrome.storage.local.set).not.toHaveBeenCalled()
    expect(result.current.message).toEqual({
      kind: 'error',
      text: 'The first row must contain exactly the two columns "domain" and "addiction".',
    })
  })

  it('refuses a file above 1 MB without reading it', async () => {
    const { result, replaceAddictions } = setup()
    const huge = csvFile('domain,addiction\n')
    Object.defineProperty(huge, 'size', { value: 1_000_001 })
    const read = vi.spyOn(huge, 'text')

    await act(() => result.current.importFile(huge))

    expect(read).not.toHaveBeenCalled()
    expect(replaceAddictions).not.toHaveBeenCalled()
    expect(result.current.message).toEqual({
      kind: 'error',
      text: 'The file is too large. Choose a CSV file below 1 MB.',
    })
  })

  it('reports an error when the file cannot be read', async () => {
    const { result, replaceAddictions } = setup()
    const broken = csvFile('x')
    vi.spyOn(broken, 'text').mockRejectedValue(new Error('read error'))

    await act(() => result.current.importFile(broken))

    expect(replaceAddictions).not.toHaveBeenCalled()
    expect(result.current.message).toEqual({
      kind: 'error',
      text: 'The import failed. Please check the file and try again.',
    })
  })

  it('does not change the addictions when the stored websites cannot be read', async () => {
    mock.chrome.storage.local.get.mockRejectedValueOnce(new Error('storage unavailable'))
    const { result, replaceAddictions } = setup()

    await act(() => result.current.importFile(csvFile('domain,addiction\na.com,New\n')))

    expect(replaceAddictions).not.toHaveBeenCalled()
    expect(result.current.message?.kind).toBe('error')
  })

  it('replaces an earlier message', async () => {
    const { result } = setup()
    await act(() => result.current.importFile(csvFile('')))
    expect(result.current.message?.kind).toBe('error')

    await act(() => result.current.importFile(csvFile('domain,addiction\n')))

    expect(result.current.message).toEqual({
      kind: 'success',
      text: 'Imported 0 addictions and 0 websites.',
    })
  })
})
