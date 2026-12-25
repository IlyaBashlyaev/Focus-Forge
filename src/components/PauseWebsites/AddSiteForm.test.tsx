import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AddSiteResult } from '../../hooks/usePauseSites'
import { createChromeMock, type ChromeMock } from '../../test/chromeMock'
import type { Addiction } from '../../types'
import { AddSiteForm } from './AddSiteForm'

const ADDICTIONS: Addiction[] = [
  { id: 'social-media', name: 'Social Media' },
  { id: 'video-games', name: 'Video Games' },
]

let mock: ChromeMock

function setup(
  onAdd: (input: string, addictionId: string | null) => AddSiteResult = () => ({ ok: true }),
  disabled = false,
) {
  const spy = vi.fn(onAdd)
  render(<AddSiteForm addictions={ADDICTIONS} disabled={disabled} onAdd={spy} />)
  return spy
}

const field = () => screen.getByRole('textbox', { name: 'Website' })
const add = () => screen.getByRole('button', { name: 'Add' })

beforeEach(() => {
  mock = createChromeMock()
  mock.install()
})

describe('AddSiteForm', () => {
  it('disables "Add" while the field is empty', async () => {
    setup()
    expect(add()).toBeDisabled()

    await userEvent.type(field(), 'a.com')
    expect(add()).toBeEnabled()
  })

  it('passes the input and "no addiction" to `onAdd` and clears the field on success', async () => {
    const onAdd = setup()

    await userEvent.type(field(), 'youtube.com')
    await userEvent.click(add())

    expect(onAdd).toHaveBeenCalledWith('youtube.com', null)
    expect(field()).toHaveValue('')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('passes the chosen addiction', async () => {
    const onAdd = setup()

    await userEvent.selectOptions(screen.getByRole('combobox'), 'video-games')
    await userEvent.type(field(), 'steam.com{Enter}')

    expect(onAdd).toHaveBeenCalledWith('steam.com', 'video-games')
  })

  it('lists "No addiction" and every addiction', () => {
    setup()

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['No addiction', 'Social Media', 'Video Games'])
  })

  it('shows the error of a rejected site, keeps the input and marks the field invalid', async () => {
    setup(() => ({ ok: false, error: 'This website is already in the list.' }))

    await userEvent.type(field(), 'youtube.com')
    await userEvent.click(add())

    expect(screen.getByRole('alert')).toHaveTextContent('This website is already in the list.')
    expect(field()).toHaveValue('youtube.com')
    expect(field()).toHaveAttribute('aria-invalid', 'true')
  })

  it('clears the error as soon as the user types again', async () => {
    setup(() => ({ ok: false, error: 'Nope' }))
    await userEvent.type(field(), 'x')
    await userEvent.click(add())
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await userEvent.type(field(), 'y')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(field()).toHaveAttribute('aria-invalid', 'false')
  })

  it('disables every control while `disabled` is set', () => {
    setup(undefined, true)

    expect(field()).toBeDisabled()
    expect(add()).toBeDisabled()
    expect(screen.getByRole('combobox')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add current site' })).toBeDisabled()
  })
})

describe('AddSiteForm "Add current site"', () => {
  const current = () => screen.getByRole('button', { name: 'Add current site' })

  it('adds the URL of the active tab', async () => {
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'https://www.reddit.com/r/all' }])
    const onAdd = setup()

    await userEvent.click(current())

    expect(mock.chrome.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true })
    expect(onAdd).toHaveBeenCalledWith('https://www.reddit.com/r/all', null)
  })

  it('uses the chosen addiction', async () => {
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'https://reddit.com' }])
    const onAdd = setup()

    await userEvent.selectOptions(screen.getByRole('combobox'), 'social-media')
    await userEvent.click(current())

    expect(onAdd).toHaveBeenCalledWith('https://reddit.com', 'social-media')
  })

  it('shows an error when the tab has no URL', async () => {
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1 }])
    const onAdd = setup()

    await userEvent.click(current())

    expect(await screen.findByRole('alert')).toHaveTextContent("The current tab can't be added.")
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('shows an error when there is no active tab', async () => {
    mock.chrome.tabs.query.mockResolvedValue([])
    setup()

    await userEvent.click(current())

    expect(await screen.findByRole('alert')).toHaveTextContent("The current tab can't be added.")
  })

  it('shows the error of `onAdd` for a tab that cannot be used', async () => {
    mock.chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'chrome://extensions' }])
    setup(() => ({ ok: false, error: 'Enter a valid website, e.g. youtube.com' }))

    await userEvent.click(current())

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid website'),
    )
  })
})
