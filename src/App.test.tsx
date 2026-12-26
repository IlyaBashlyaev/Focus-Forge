import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createChromeMock } from './test/chromeMock'

const VIDEOS = [{ name: 'Calm video', link: 'https://open.spotify.com/track/ZZZ999' }]

/** `Nav` reads the environment when it is imported, so import a fresh `App` per mode. */
async function renderApp(inExtension: boolean) {
  vi.resetModules()
  if (inExtension) createChromeMock().install()
  const { default: App } = await import('./App')
  render(<App />)
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ json: async () => VIDEOS }) as Response),
  )
})

describe('App in a plain browser tab', () => {
  it('shows the title, the theme toggle and the Focus Timer first', async () => {
    await renderApp(false)

    expect(screen.getByRole('heading', { name: 'Focus Forge' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Toggle color theme' })).toBeInTheDocument()
    expect(screen.getByText('01:00')).toBeInTheDocument()
  })

  it('shows the Addictions page', async () => {
    await renderApp(false)

    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))

    expect(screen.getByPlaceholderText('e.g. Doomscrolling')).toBeInTheDocument()
    expect(screen.queryByText('01:00')).not.toBeInTheDocument()
  })

  it('shows Useful Videos from the group "Tools" and never "Pause Websites"', async () => {
    await renderApp(false)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    expect(await screen.findByText('Calm video')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Website' })).not.toBeInTheDocument()
    expect(screen.queryByText('Pause Websites')).not.toBeInTheDocument()
  })

  it('toggles the dark theme', async () => {
    await renderApp(false)

    await userEvent.click(screen.getByRole('button', { name: 'Toggle color theme' }))

    expect(document.documentElement).toHaveClass('dark')
  })

  it('shares the addictions between the pages', async () => {
    await renderApp(false)

    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await userEvent.type(screen.getByPlaceholderText('e.g. Doomscrolling'), 'Doomscrolling{Enter}')
    await userEvent.click(screen.getByRole('tab', { name: 'Focus Timer' }))

    expect(screen.getByRole('option', { name: 'Doomscrolling' })).toBeInTheDocument()
  })

  it('removes an addiction from the Focus Timer when it is deleted', async () => {
    await renderApp(false)

    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Social Media' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Focus Timer' }))

    expect(screen.queryByRole('option', { name: 'Social Media' })).not.toBeInTheDocument()
    expect(screen.getByText('resisting Video Games')).toBeInTheDocument()
  })
})

describe('App group "Data"', () => {
  it('is not offered in a plain browser tab', async () => {
    await renderApp(false)

    expect(screen.queryByRole('tab', { name: 'Data' })).not.toBeInTheDocument()
  })

  it('opens the page "Data" with the buttons "Export" and "Import" inside the extension', async () => {
    await renderApp(true)

    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument()
    expect(screen.getByText(/adds the content of such a file/)).toBeInTheDocument()
    expect(screen.queryByText('01:00')).not.toBeInTheDocument()
  })

  it('shows the result of an import on the page', async () => {
    await renderApp(true)
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    await userEvent.upload(
      screen.getByLabelText('CSV file to import'),
      new File(['domain,addiction\nhttps://youtube.com/,Doomscrolling\n'], 'x.csv', {
        type: 'text/csv',
      }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 addiction and 1 website.')
  })

  it('shows the imported addiction on the other pages', async () => {
    await renderApp(true)
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))
    await userEvent.upload(
      screen.getByLabelText('CSV file to import'),
      new File(['domain,addiction\n,Doomscrolling\n'], 'x.csv', { type: 'text/csv' }),
    )
    await screen.findByRole('status')

    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))

    expect(screen.getByRole('option', { name: 'Doomscrolling' })).toBeInTheDocument()
  })

  it('shows an error on the page for a file with wrong columns', async () => {
    await renderApp(true)
    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    await userEvent.upload(
      screen.getByLabelText('CSV file to import'),
      new File(['site,addiction\na.com,x\n'], 'x.csv', { type: 'text/csv' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent('exactly the two columns')
  })
})

describe('App inside the extension', () => {
  it('shows "Pause Websites" before "Useful Videos"', async () => {
    await renderApp(true)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    const names = screen.getAllByRole('tab').map((tab) => tab.textContent)
    expect(names.indexOf('Pause Websites')).toBeGreaterThan(-1)
    expect(names.indexOf('Pause Websites')).toBeLessThan(names.indexOf('Useful Videos'))
  })

  it('opens the page "Pause Websites" with the form and the settings', async () => {
    await renderApp(true)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    expect(screen.getByRole('textbox', { name: 'Website' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Pause websites' })).toBeInTheDocument()
  })

  it('offers the addictions of the app in "Pause Websites"', async () => {
    await renderApp(true)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    expect(screen.getByRole('option', { name: 'Video Games' })).toBeInTheDocument()
  })

  it('switches from "Pause Websites" to "Useful Videos"', async () => {
    await renderApp(true)
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    await userEvent.click(screen.getByRole('tab', { name: 'Useful Videos' }))

    expect(await screen.findByText('Calm video')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Website' })).not.toBeInTheDocument()
  })
})
