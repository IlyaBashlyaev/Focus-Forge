import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PAUSE_SITES_KEY } from '../lib/pauseStorage'
import { createChromeMock, type ChromeMock } from '../test/chromeMock'

/**
 * The order of "Addictions" and "Pause Websites" is chosen by the user, stored (in
 * `localStorage` and in `chrome.storage.local`), and followed by every other place that
 * lists the same data. The whole `App` runs on the fake `chrome`; a second `render` is a
 * reopened popup.
 */

let mock: ChromeMock

async function openApp() {
  vi.resetModules()
  mock.install()
  const download = await import('../lib/download')
  const downloadFile = vi.spyOn(download, 'downloadTextFile').mockImplementation(() => {})
  const { default: App } = await import('../App')
  const view = render(<App />)
  return { ...view, downloadFile }
}

const names = () =>
  screen
    .getAllByRole('listitem')
    .map((row) => row.querySelector('span')?.textContent ?? '')

async function moveDown(label: string, times = 1) {
  screen.getByRole('button', { name: `Reorder ${label}` }).focus()
  await userEvent.keyboard('{ArrowDown}'.repeat(times))
}

beforeEach(() => {
  mock = createChromeMock()
  window.localStorage.setItem(
    'focus-forge-addictions',
    JSON.stringify([
      { id: 'a', name: 'Alpha' },
      { id: 'b', name: 'Beta' },
      { id: 'c', name: 'Gamma' },
    ]),
  )
  mock.chrome.storage.local.data[PAUSE_SITES_KEY] = [
    { id: '1', hostname: 'one.com', addictionId: 'a' },
    { id: '2', hostname: 'two.com', addictionId: null },
    { id: '3', hostname: 'three.com', addictionId: 'c' },
  ]
})

describe('order of the addictions', () => {
  it('is stored in `localStorage` and kept when the popup is opened again', async () => {
    const first = await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await moveDown('Alpha', 2)
    expect(names()).toEqual(['Beta', 'Gamma', 'Alpha'])
    expect(
      JSON.parse(window.localStorage.getItem('focus-forge-addictions')!).map(
        (addiction: { name: string }) => addiction.name,
      ),
    ).toEqual(['Beta', 'Gamma', 'Alpha'])
    first.unmount()

    await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))

    expect(names()).toEqual(['Beta', 'Gamma', 'Alpha'])
  })

  it('is followed by the select of the Focus Timer and by the select of "Pause Websites"', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await moveDown('Alpha', 2)

    await userEvent.click(screen.getByRole('tab', { name: 'Focus Timer' }))
    const timerOptions = screen.getAllByRole('option').map((option) => option.textContent)
    expect(timerOptions).toEqual(['Beta', 'Gamma', 'Alpha'])

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    const feeds = screen.getByLabelText('Feeds')
    expect(
      Array.from(feeds.querySelectorAll('option')).map((option) => option.textContent),
    ).toEqual(['No addiction', 'Beta', 'Gamma', 'Alpha'])
  })

  it('does not change which addiction a website is linked to', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await moveDown('Alpha', 2)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    expect(await screen.findByRole('combobox', { name: 'Addiction for one.com' })).toHaveDisplayValue('Alpha')
    expect(screen.getByRole('combobox', { name: 'Addiction for three.com' })).toHaveDisplayValue('Gamma')
  })
})

describe('order of the paused websites', () => {
  const sites = () =>
    screen
      .getAllByRole('listitem')
      .map((row) => row.querySelector('span')?.textContent ?? '')

  it('is stored in `chrome.storage.local` and kept when the popup is opened again', async () => {
    const first = await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    await screen.findByText('one.com')
    await moveDown('one.com')
    await waitFor(() => expect(sites()).toEqual(['two.com', 'one.com', 'three.com']))
    expect(
      (mock.chrome.storage.local.data[PAUSE_SITES_KEY] as { hostname: string }[]).map(
        (site) => site.hostname,
      ),
    ).toEqual(['two.com', 'one.com', 'three.com'])
    first.unmount()

    await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    await screen.findByText('one.com')
    expect(sites()).toEqual(['two.com', 'one.com', 'three.com'])
  })

  it('keeps the statistics and the addiction of a website that moves', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    await screen.findByText('one.com')

    await moveDown('one.com')

    expect(screen.getByRole('combobox', { name: 'Addiction for one.com' })).toHaveDisplayValue('Alpha')
  })
})

describe('export', () => {
  it('lists the websites and the addictions in the chosen order', async () => {
    const { downloadFile } = await openApp()
    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await moveDown('Alpha', 2)
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    await screen.findByText('one.com')
    await moveDown('one.com', 2)
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    await userEvent.click(screen.getByRole('button', { name: 'Export' }))

    await waitFor(() => expect(downloadFile).toHaveBeenCalled())
    const [, csv] = downloadFile.mock.calls[0] as [string, string]
    expect(csv).toBe(
      [
        'domain,addiction',
        'two.com,',
        'three.com,Gamma',
        'one.com,Alpha',
        ',Beta',
        '',
      ].join('\r\n'),
    )
  })
})
