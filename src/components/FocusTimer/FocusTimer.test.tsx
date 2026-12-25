import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Addiction } from '../../types'
import { FocusTimer } from './FocusTimer'

const ADDICTIONS: Addiction[] = [
  { id: 'social-media', name: 'Social Media' },
  { id: 'video-games', name: 'Video Games' },
]

function setup(addictions: Addiction[] = ADDICTIONS) {
  vi.useFakeTimers()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const view = render(<FocusTimer addictions={addictions} />)
  // The ring draws its first frames before it may move; let them pass.
  act(() => void vi.advanceTimersByTime(50))
  return { user, ...view }
}

const minutes = () => screen.getByLabelText('Focus time (min)')
const seconds = () => screen.getByLabelText('Focus time (sec)')
const start = () => screen.getByRole('button', { name: 'Start' })
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

/** Set the time directly; `userEvent.type` would clamp after every key stroke. */
function setTime(min: number, sec: number) {
  fireEvent.change(minutes(), { target: { value: String(min) } })
  fireEvent.change(seconds(), { target: { value: String(sec) } })
}

let playSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})

describe('FocusTimer initial state', () => {
  it('shows 01:00 with the first addiction selected', () => {
    setup()

    expect(screen.getByText('01:00')).toBeInTheDocument()
    expect(screen.getByText('resisting Social Media')).toBeInTheDocument()
    expect(minutes()).toHaveValue(1)
    expect(seconds()).toHaveValue(0)
    expect(screen.getByRole('combobox')).toHaveValue('social-media')
  })

  it('offers every addiction in the select', () => {
    setup()

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['Social Media', 'Video Games'])
  })

  it('asks to add an addiction first when there is none', () => {
    setup([])

    expect(screen.getByRole('option', { name: 'Add an addiction first' })).toBeInTheDocument()
    expect(screen.queryByText(/resisting/)).not.toBeInTheDocument()
  })
})

describe('FocusTimer setting the time', () => {
  it('shows the entered time and resets the countdown', () => {
    setup()

    setTime(25, 30)

    expect(screen.getByText('25:30')).toBeInTheDocument()
  })

  it('clamps minutes to 0..99 and seconds to 0..59', () => {
    setup()

    setTime(150, 99)
    expect(minutes()).toHaveValue(99)
    expect(seconds()).toHaveValue(59)
    expect(screen.getByText('99:59')).toBeInTheDocument()

    setTime(-4, -1)
    expect(minutes()).toHaveValue(0)
    expect(seconds()).toHaveValue(0)
  })

  it('disables "Start" when the time is 00:00', () => {
    setup()

    setTime(0, 0)

    expect(start()).toBeDisabled()
    expect(screen.getByText('00:00')).toBeInTheDocument()
  })

  it('changes the displayed addiction', async () => {
    const { user } = setup()

    await user.selectOptions(screen.getByRole('combobox'), 'video-games')

    expect(screen.getByText('resisting Video Games')).toBeInTheDocument()
  })

  it('falls back to the first addiction when the selected one disappears', async () => {
    const { user, rerender } = setup()
    await user.selectOptions(screen.getByRole('combobox'), 'video-games')

    rerender(<FocusTimer addictions={[ADDICTIONS[0]]} />)

    expect(screen.getByText('resisting Social Media')).toBeInTheDocument()
  })
})

describe('FocusTimer running', () => {
  it('counts down once per second', async () => {
    const { user } = setup()

    await user.click(start())
    tick(1000)
    expect(screen.getByText('00:59')).toBeInTheDocument()

    tick(4000)
    expect(screen.getByText('00:55')).toBeInTheDocument()
  })

  it('swaps "Start" for "Pause" and locks the inputs while running', async () => {
    const { user } = setup()

    await user.click(start())

    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()
    expect(minutes()).toBeDisabled()
    expect(seconds()).toBeDisabled()
    expect(screen.getByRole('combobox')).toBeDisabled()
  })

  it('pauses, keeps the remaining time and resumes from it', async () => {
    const { user } = setup()

    await user.click(start())
    tick(10_000)
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    tick(30_000)

    expect(screen.getByText('00:50')).toBeInTheDocument()
    expect(minutes()).toBeEnabled()

    await user.click(start())
    tick(5000)
    expect(screen.getByText('00:45')).toBeInTheDocument()
  })

  it('resets to the full time and unlocks the inputs', async () => {
    const { user } = setup()

    await user.click(start())
    tick(20_000)
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(screen.getByText('01:00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(minutes()).toBeEnabled()
  })

  it('resets to the time that was set, not to one minute', async () => {
    const { user } = setup()
    setTime(0, 10)

    await user.click(start())
    tick(4000)
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(screen.getByText('00:10')).toBeInTheDocument()
  })

  it('stops the sound when reset', async () => {
    const { user } = setup()
    const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause')

    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(pauseSpy).toHaveBeenCalled()
  })
})

describe('FocusTimer ring', () => {
  /** Share of the ring that the line is heading for, read from the SVG. */
  function ringTarget(container: HTMLElement) {
    const [, bar] = Array.from(container.querySelectorAll('circle'))
    const circumference = 2 * Math.PI * Number(bar.getAttribute('r'))
    return 1 - Number(bar.getAttribute('stroke-dashoffset')) / circumference
  }

  it('stands still while nothing runs', () => {
    const { container } = setup()

    expect(ringTarget(container)).toBeCloseTo(0)
    expect(container.querySelector('circle:last-of-type')).toHaveClass('duration-300')
  })

  it('starts moving the moment "Start" is pressed, toward the first second', async () => {
    const { user, container } = setup()
    setTime(0, 10)

    await user.click(start())

    expect(ringTarget(container)).toBeCloseTo(1 / 10)
  })

  it('always heads for the second that the digits will show next', async () => {
    const { user, container } = setup()
    setTime(0, 10)
    await user.click(start())

    tick(3000)

    expect(screen.getByText('00:07')).toBeInTheDocument()
    expect(ringTarget(container)).toBeCloseTo(4 / 10)
  })

  it('reaches the full circle during the last second, when the sound plays', async () => {
    const { user, container } = setup()
    setTime(0, 3)
    await user.click(start())

    tick(2000)
    expect(screen.getByText('00:01')).toBeInTheDocument()
    expect(ringTarget(container)).toBeCloseTo(1)

    tick(1000)
    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(ringTarget(container)).toBeCloseTo(1)
  })

  it('goes back to the digits when paused', async () => {
    const { user, container } = setup()
    setTime(0, 10)
    await user.click(start())
    tick(4000)

    await user.click(screen.getByRole('button', { name: 'Pause' }))

    expect(ringTarget(container)).toBeCloseTo(4 / 10)
  })

  it('goes back to empty when reset', async () => {
    const { user, container } = setup()
    setTime(0, 10)
    await user.click(start())
    tick(4000)

    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(ringTarget(container)).toBeCloseTo(0)
  })
})

describe('FocusTimer finishing', () => {
  async function runToTheEnd() {
    const view = setup()
    setTime(0, 3)
    await view.user.click(start())
    tick(3000)
    return view
  }

  it('shows 00:00 and the success message', async () => {
    await runToTheEnd()

    expect(screen.getByText('00:00')).toBeInTheDocument()
    expect(screen.getByText('Loop broken. Well done.')).toBeInTheDocument()
  })

  it('plays the finish sound once and stops running', async () => {
    await runToTheEnd()

    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()

    tick(5000)
    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(screen.getByText('00:00')).toBeInTheDocument()
  })

  it('survives a blocked autoplay', async () => {
    playSpy.mockRejectedValue(new DOMException('blocked', 'NotAllowedError'))

    await runToTheEnd()

    expect(screen.getByText('Loop broken. Well done.')).toBeInTheDocument()
  })

  it('does not start again from 00:00', async () => {
    const { user } = await runToTheEnd()

    await user.click(start())

    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
  })

  it('hides the message after a reset', async () => {
    const { user } = await runToTheEnd()

    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(screen.queryByText('Loop broken. Well done.')).not.toBeInTheDocument()
    expect(screen.getByText('00:03')).toBeInTheDocument()
  })

  it('hides the message when a new time is entered', async () => {
    await runToTheEnd()

    setTime(0, 5)

    expect(screen.queryByText('Loop broken. Well done.')).not.toBeInTheDocument()
  })
})
