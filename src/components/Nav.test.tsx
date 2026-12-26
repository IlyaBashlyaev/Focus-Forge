import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createChromeMock } from '../test/chromeMock'
import type { Section } from '../types'

/**
 * `Nav` decides at import time whether it runs inside the extension, so each test
 * prepares the environment first and then imports a fresh copy of the module.
 */
async function loadNav(inExtension: boolean) {
  vi.resetModules()
  if (inExtension) createChromeMock().install()
  return (await import('./Nav')).Nav
}

function Harness({ Nav, initial = 'timer' }: { Nav: Awaited<ReturnType<typeof loadNav>>; initial?: Section }) {
  const [active, setActive] = useState<Section>(initial)
  return (
    <>
      <Nav active={active} onChange={setActive} />
      <output data-testid="active">{active}</output>
    </>
  )
}

const groups = () => screen.getByRole('tablist', { name: 'Groups' })
const active = () => screen.getByTestId('active')

describe('Nav inside the extension', () => {
  let Nav: Awaited<ReturnType<typeof loadNav>>

  beforeEach(async () => {
    Nav = await loadNav(true)
  })

  it('shows the groups "Focus", "Tools" and "Data"', () => {
    render(<Harness Nav={Nav} />)

    const tabs = within(groups()).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Focus', 'Tools', 'Data'])
  })

  it('shows the buttons "Export" and "Import" instead of page tabs in the group "Data"', async () => {
    render(<Harness Nav={Nav} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Data' }))

    expect(active()).toHaveTextContent('data')
    const toolbar = screen.getByRole('toolbar', { name: 'Data' })
    expect(within(toolbar).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Export',
      'Import',
    ])
    expect(screen.queryByRole('tablist', { name: 'Data' })).not.toBeInTheDocument()
    expect(screen.queryByRole('toolbar', { name: 'Focus' })).not.toBeInTheDocument()
  })

  it('calls `onExport` when "Export" is clicked', async () => {
    const onExport = vi.fn()
    render(<Nav active="data" onChange={() => {}} onExport={onExport} />)

    await userEvent.click(screen.getByRole('button', { name: 'Export' }))

    expect(onExport).toHaveBeenCalledTimes(1)
  })

  it('opens the file chooser when "Import" is clicked', async () => {
    render(<Nav active="data" onChange={() => {}} />)
    const input = screen.getByLabelText('CSV file to import') as HTMLInputElement
    const click = vi.spyOn(input, 'click')

    await userEvent.click(screen.getByRole('button', { name: 'Import' }))

    expect(click).toHaveBeenCalledTimes(1)
    expect(input).toHaveAttribute('accept', '.csv,text/csv')
  })

  it('passes the chosen file to `onImport` and resets the field', async () => {
    const onImport = vi.fn()
    render(<Nav active="data" onChange={() => {}} onImport={onImport} />)
    const input = screen.getByLabelText('CSV file to import') as HTMLInputElement
    const file = new File(['domain,addiction'], 'data.csv', { type: 'text/csv' })

    await userEvent.upload(input, file)

    expect(onImport).toHaveBeenCalledWith(file)
    expect(input.value).toBe('')
  })

  it('ignores a closed file chooser and works without handlers', async () => {
    const onImport = vi.fn()
    render(<Nav active="data" onChange={() => {}} onImport={onImport} />)
    const input = screen.getByLabelText('CSV file to import')

    fireEvent.change(input)
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))

    expect(onImport).not.toHaveBeenCalled()
  })

  it('shows the pages of the active group, in order', () => {
    render(<Harness Nav={Nav} />)

    const pages = within(screen.getByRole('tablist', { name: 'Focus' })).getAllByRole('tab')
    expect(pages.map((tab) => tab.textContent)).toEqual(['Focus Timer', 'Addictions'])
    expect(screen.getByRole('tab', { name: 'Focus Timer' })).toHaveAttribute('aria-selected', 'true')
  })

  it('puts "Pause Websites" before "Useful Videos" in the group "Tools"', async () => {
    render(<Harness Nav={Nav} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    const pages = within(screen.getByRole('tablist', { name: 'Tools' })).getAllByRole('tab')
    expect(pages.map((tab) => tab.textContent)).toEqual(['Pause Websites', 'Useful Videos'])
  })

  it('opens the first page of a group when the group is clicked', async () => {
    render(<Harness Nav={Nav} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    expect(active()).toHaveTextContent('pause')
    expect(screen.getByRole('tab', { name: 'Tools' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Focus' })).toHaveAttribute('aria-selected', 'false')
  })

  it('selects a page with the second layer', async () => {
    render(<Harness Nav={Nav} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))

    expect(active()).toHaveTextContent('addictions')
    expect(screen.getByRole('tab', { name: 'Addictions' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Focus Timer' })).toHaveAttribute('aria-selected', 'false')
  })

  it('returns to the last visited page when a group is opened again', async () => {
    render(<Harness Nav={Nav} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Addictions' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Useful Videos' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Focus' }))
    expect(active()).toHaveTextContent('addictions')

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))
    expect(active()).toHaveTextContent('videos')
  })

  it('selects the group of the active page, even when it is set from outside', () => {
    render(<Harness Nav={Nav} initial="videos" />)

    expect(screen.getByRole('tab', { name: 'Tools' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Useful Videos' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})

describe('Nav in a plain browser tab', () => {
  it('hides "Pause Websites" and, with it, the second layer of "Tools"', async () => {
    const Nav = await loadNav(false)
    render(<Harness Nav={Nav} />)

    expect(screen.queryByRole('tab', { name: 'Pause Websites' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Tools' }))

    // "Tools" has only one visible page, so it opens "Useful Videos" without a second layer.
    expect(active()).toHaveTextContent('videos')
    expect(screen.queryByRole('tablist', { name: 'Tools' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Useful Videos' })).not.toBeInTheDocument()
  })

  it('hides the group "Data", because it needs the extension', async () => {
    const Nav = await loadNav(false)
    render(<Harness Nav={Nav} />)

    expect(screen.queryByRole('tab', { name: 'Data' })).not.toBeInTheDocument()
    expect(within(groups()).getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Focus',
      'Tools',
    ])
  })

  it('keeps the group "Focus" with its two pages', async () => {
    const Nav = await loadNav(false)
    render(<Harness Nav={Nav} />)

    expect(screen.getByRole('tablist', { name: 'Focus' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Addictions' })).toBeInTheDocument()
  })
})
