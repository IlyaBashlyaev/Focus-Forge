import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BYPASS_OPTIONS, DEFAULT_PAUSE_SETTINGS, WAIT_OPTIONS } from '../../lib/pauseStorage'
import type { PauseSettings } from '../../types'
import { PauseSettingsCard } from './PauseSettingsCard'

function setup(settings: PauseSettings = DEFAULT_PAUSE_SETTINGS) {
  const onChange = vi.fn()
  render(<PauseSettingsCard settings={settings} onChange={onChange} />)
  return { onChange }
}

const wait = () => screen.getByLabelText('Wait before continuing')
const stay = () => screen.getByLabelText('Site stays open for')

const optionTexts = (select: HTMLElement) =>
  Array.from(select.querySelectorAll('option')).map((option) => option.textContent)

describe('PauseSettingsCard', () => {
  it('shows the current settings', () => {
    setup({ enabled: true, waitSeconds: 20, bypassMinutes: 5 })

    expect(screen.getByRole('switch', { name: 'Pause websites' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(wait()).toHaveValue('20')
    expect(stay()).toHaveValue('5')
  })

  it('offers 5, 10, 20 and 30 seconds, without 1 second', () => {
    setup()

    expect(optionTexts(wait())).toEqual(['5 s', '10 s', '20 s', '30 s'])
    expect(optionTexts(wait())).toHaveLength(WAIT_OPTIONS.length)
  })

  it('offers 1, 5, 10, 20 and 30 minutes', () => {
    setup()

    expect(optionTexts(stay())).toEqual(['1 min', '5 min', '10 min', '20 min', '30 min'])
    expect(optionTexts(stay())).toHaveLength(BYPASS_OPTIONS.length)
  })

  it('reflects a disabled pause on the switch', () => {
    setup({ ...DEFAULT_PAUSE_SETTINGS, enabled: false })

    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  })

  it('reports the switch toggled and keeps the other values', async () => {
    const { onChange } = setup()

    await userEvent.click(screen.getByRole('switch'))

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PAUSE_SETTINGS, enabled: false })
  })

  it('reports a new waiting time as a number', async () => {
    const { onChange } = setup()

    await userEvent.selectOptions(wait(), '30')

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PAUSE_SETTINGS, waitSeconds: 30 })
  })

  it('reports a new bypass time as a number', async () => {
    const { onChange } = setup()

    await userEvent.selectOptions(stay(), '1')

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PAUSE_SETTINGS, bypassMinutes: 1 })
  })
})
