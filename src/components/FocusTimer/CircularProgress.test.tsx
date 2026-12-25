import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CircularProgress } from './CircularProgress'

function circles(container: HTMLElement) {
  const [track, bar] = Array.from(container.querySelectorAll('circle'))
  return { track, bar }
}

describe('CircularProgress', () => {
  it('renders its children in the middle', () => {
    render(<CircularProgress progress={0}>12:34</CircularProgress>)

    expect(screen.getByText('12:34')).toBeInTheDocument()
  })

  it('uses the default size of 280 and a radius that fits the stroke', () => {
    const { container } = render(<CircularProgress progress={0} />)
    const svg = container.querySelector('svg')!
    const { bar } = circles(container)

    expect(svg).toHaveAttribute('width', '280')
    expect(svg).toHaveAttribute('height', '280')
    expect(bar).toHaveAttribute('r', String((280 - 14) / 2))
    expect(bar).toHaveAttribute('cx', '140')
  })

  it('respects custom `size` and `strokeWidth`', () => {
    const { container } = render(<CircularProgress progress={0} size={100} strokeWidth={10} />)
    const { bar } = circles(container)

    expect(container.querySelector('svg')).toHaveAttribute('width', '100')
    expect(bar).toHaveAttribute('r', '45')
    expect(bar).toHaveAttribute('stroke-width', '10')
  })

  it('shows an empty bar at 0, a half bar at 0.5 and a full bar at 1', () => {
    const radius = (280 - 14) / 2
    const circumference = 2 * Math.PI * radius

    const empty = render(<CircularProgress progress={0} />)
    expect(Number(circles(empty.container).bar.getAttribute('stroke-dashoffset'))).toBeCloseTo(
      circumference,
    )
    empty.unmount()

    const half = render(<CircularProgress progress={0.5} />)
    expect(Number(circles(half.container).bar.getAttribute('stroke-dashoffset'))).toBeCloseTo(
      circumference / 2,
    )
    half.unmount()

    const full = render(<CircularProgress progress={1} />)
    expect(Number(circles(full.container).bar.getAttribute('stroke-dashoffset'))).toBeCloseTo(0)
  })

  it('clamps progress below 0 and above 1', () => {
    const circumference = 2 * Math.PI * ((280 - 14) / 2)

    const below = render(<CircularProgress progress={-3} />)
    expect(Number(circles(below.container).bar.getAttribute('stroke-dashoffset'))).toBeCloseTo(
      circumference,
    )
    below.unmount()

    const above = render(<CircularProgress progress={7} />)
    expect(Number(circles(above.container).bar.getAttribute('stroke-dashoffset'))).toBeCloseTo(0)
  })
})

describe('CircularProgress while a countdown runs', () => {
  const circumference = 2 * Math.PI * ((280 - 14) / 2)
  const offsetOf = (container: HTMLElement) =>
    Number(circles(container).bar.getAttribute('stroke-dashoffset'))

  it('aims at `nextProgress` instead of `progress`', () => {
    const { container } = render(<CircularProgress progress={0.2} nextProgress={0.3} />)

    expect(offsetOf(container)).toBeCloseTo(circumference * 0.7)
  })

  it('moves at constant speed for one second', () => {
    const { container } = render(<CircularProgress progress={0.2} nextProgress={0.3} />)

    expect(circles(container).bar).toHaveClass('duration-1000', 'ease-linear')
  })

  it('moves quickly when nothing runs', () => {
    const { container } = render(<CircularProgress progress={0.2} />)

    expect(circles(container).bar).toHaveClass('duration-300')
    expect(circles(container).bar).not.toHaveClass('duration-1000')
  })

  it('clamps `nextProgress` to the full circle', () => {
    const { container } = render(<CircularProgress progress={0.9} nextProgress={1.4} />)

    expect(offsetOf(container)).toBeCloseTo(0)
  })

  it('treats a `nextProgress` of 0 as running, not as missing', () => {
    const { container } = render(<CircularProgress progress={0.5} nextProgress={0} />)

    expect(offsetOf(container)).toBeCloseTo(circumference)
    expect(circles(container).bar).toHaveClass('duration-1000')
  })
})
