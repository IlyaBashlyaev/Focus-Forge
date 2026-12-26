import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PAUSE_SITES_KEY } from '../lib/pauseStorage'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'

/**
 * Integration of "Data" with the two pages whose content it moves: the lists written by
 * an import show up on "Addictions" and "Pause Websites", and an export contains what
 * those pages show. The whole `App` runs on the fake `chrome`.
 */

let mock: ChromeMock
let downloadFile: ReturnType<typeof vi.spyOn>

async function renderApp() {
  vi.resetModules()
  mock.install()
  // The spy must be on the copy of the module that the fresh `App` imports.
  const download = await import('../lib/download')
  downloadFile = vi.spyOn(download, 'downloadTextFile').mockImplementation(() => {})
  const { default: App } = await import('../App')
  render(<App />)
}

const csvFile = (text: string) => new File([text], 'data.csv', { type: 'text/csv' })

async function importCsv(text: string) {
  await userEvent.click(screen.getByRole('tab', { name: 'Data' }))
  await userEvent.upload(screen.getByLabelText('CSV file to import'), csvFile(text))
  return screen.findByRole('status')
}

beforeEach(() => {
  mock = createChromeMock()
})

describe('import', () => {
  it('fills "Addictions" and "Pause Websites" from one file', async () => {
    await renderApp()

    await importCsv(
      [
        'domain,addiction',
        'https://youtube.com/,Social Media',
        'HTTPS://www.Reddit.com/r/all,Doomscrolling',
        ',Snacking',
        'steam.com,Doomscrolling',
      ].join('\n'),
    )

    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    expect(screen.getByText('Doomscrolling')).toBeInTheDocument()
    expect(screen.getByText('Snacking')).toBeInTheDocument()
    // `Social Media` was in the list already and is not added a second time.
    expect(screen.getAllByText('Social Media')).toHaveLength(1)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    expect(await screen.findByText('youtube.com')).toBeInTheDocument()
    expect(screen.getByText('reddit.com')).toBeInTheDocument()
    expect(screen.getByText('steam.com')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Addiction for reddit.com' })).toHaveDisplayValue(
      'Doomscrolling',
    )
    expect(screen.getByRole('combobox', { name: 'Addiction for youtube.com' })).toHaveDisplayValue(
      'Social Media',
    )
  })

  it('raises the numbers above the lists', async () => {
    await renderApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    expect(screen.getByText('2 addictions')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))
    await userEvent.upload(
      screen.getByLabelText('CSV file to import'),
      csvFile('domain,addiction\na.com,One\nb.com,Two\nc.com,\n'),
    )
    await screen.findByRole('status')

    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    expect(screen.getByText('4 addictions')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    expect(await screen.findByText('3 websites')).toBeInTheDocument()
  })

  it('adds to the lists that exist and does not change the existing websites', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: 'old', hostname: 'youtube.com', addictionId: null },
    ]
    await renderApp()

    const status = await importCsv('domain,addiction\nyoutube.com,Social Media\nsteam.com,\n')

    expect(status).toHaveTextContent('Imported 0 addictions and 1 website. Skipped: 1 already in the list.')
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    expect(await screen.findByRole('combobox', { name: 'Addiction for youtube.com' })).toHaveDisplayValue(
      'No addiction',
    )
    expect(screen.getByText('steam.com')).toBeInTheDocument()
  })

  it('makes the imported websites pause at once, as if they were typed in', async () => {
    await renderApp()
    await importCsv('domain,addiction\nhttps://www.blocked.test/some/page,\n')

    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toEqual([
      expect.objectContaining({ hostname: 'blocked.test' }),
    ])
  })

  it('changes nothing for a file that is refused', async () => {
    await renderApp()

    const status = await importCsv('domain,addiction,notes\na.com,x,y\n')

    expect(status).toHaveTextContent('exactly the two columns')
    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toBeUndefined()
    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })
})

describe('export', () => {
  it('contains the websites of "Pause Websites" and the addictions of "Addictions"', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'youtube.com', addictionId: 'social-media' },
      { id: '2', hostname: 'wikipedia.org', addictionId: null },
    ]
    await renderApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    await userEvent.click(screen.getByRole('button', { name: 'Export' }))

    await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(1))
    const [filename, csv] = downloadFile.mock.calls[0] as [string, string]
    expect(filename).toMatch(/^focus-forge-data-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/)
    expect(csv).toBe(
      'domain,addiction\r\nyoutube.com,Social Media\r\nwikipedia.org,\r\n,Video Games\r\n',
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Exported 3 rows')
  })

  it('can be imported again without any change', async () => {
    mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
      { id: '1', hostname: 'youtube.com', addictionId: 'social-media' },
    ]
    await renderApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(downloadFile).toHaveBeenCalled())
    const [, csv] = downloadFile.mock.calls[0] as [string, string]

    await userEvent.upload(screen.getByLabelText('CSV file to import'), csvFile(csv))

    expect(await screen.findByText(/Imported 0 addictions and 0 websites/)).toBeInTheDocument()
    expect(mock.chrome.storage.local.data[PAUSE_SITES_KEY]).toHaveLength(1)
  })
})
