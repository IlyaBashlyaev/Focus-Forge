import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('main', () => {
  it('renders the app into `#root`', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => [] }) as Response))
    vi.resetModules()

    await import('./main')

    expect(await screen.findByRole('heading', { name: 'Focus Forge' })).toBeInTheDocument()
    expect(document.getElementById('root')).toContainElement(
      screen.getByRole('heading', { name: 'Focus Forge' }),
    )
  })

  it('fails loudly when there is no `#root`', async () => {
    vi.resetModules()

    await expect(import('./main')).rejects.toThrow()
  })
})
