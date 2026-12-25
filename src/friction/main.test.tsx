import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createChromeMock } from '../test/chromeMock'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('friction main', () => {
  it('renders the friction page into `#root`', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    createChromeMock().install()
    window.history.replaceState({}, '', '/friction.html')
    vi.resetModules()

    await import('./main')

    expect(await screen.findByText('Hold on a moment')).toBeInTheDocument()
    expect(document.getElementById('root')).toContainElement(screen.getByText('Hold on a moment'))
  })

  it('fails loudly when there is no `#root`', async () => {
    vi.resetModules()

    await expect(import('./main')).rejects.toThrow()
  })
})
