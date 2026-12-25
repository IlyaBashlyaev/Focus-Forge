import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from './ThemeToggle'

describe('ThemeToggle', () => {
  it('is a button with an accessible name', () => {
    render(<ThemeToggle theme="light" onToggle={() => {}} />)

    expect(screen.getByRole('button', { name: 'Toggle color theme' })).toBeInTheDocument()
  })

  it('calls `onToggle` on every click', async () => {
    const onToggle = vi.fn()
    render(<ThemeToggle theme="light" onToggle={onToggle} />)

    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('button'))

    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it('shows a different icon for each theme', () => {
    const light = render(<ThemeToggle theme="light" onToggle={() => {}} />)
    const lightPath = light.container.querySelector('path')!.getAttribute('d')
    light.unmount()

    const dark = render(<ThemeToggle theme="dark" onToggle={() => {}} />)
    const darkPath = dark.container.querySelector('path')!.getAttribute('d')

    expect(lightPath).not.toBe(darkPath)
  })
})
