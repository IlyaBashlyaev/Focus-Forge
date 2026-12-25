import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Addictions } from './Addictions'

const ADDICTIONS = [
  { id: 'a', name: 'Social Media' },
  { id: 'b', name: 'Video Games' },
]

function setup(addictions = ADDICTIONS) {
  const onAdd = vi.fn()
  const onRemove = vi.fn()
  render(<Addictions addictions={addictions} onAdd={onAdd} onRemove={onRemove} />)
  return { onAdd, onRemove }
}

describe('Addictions', () => {
  it('lists every addiction', () => {
    setup()

    expect(screen.getByText('Social Media')).toBeInTheDocument()
    expect(screen.getByText('Video Games')).toBeInTheDocument()
    expect(screen.queryByText('No addictions tracked yet.')).not.toBeInTheDocument()
  })

  it('shows a hint when the list is empty', () => {
    setup([])

    expect(screen.getByText('No addictions tracked yet.')).toBeInTheDocument()
  })

  it('disables "Add" while the input is empty or only whitespace', async () => {
    setup()
    const add = screen.getByRole('button', { name: 'Add' })
    expect(add).toBeDisabled()

    await userEvent.type(screen.getByPlaceholderText('e.g. Doomscrolling'), '   ')
    expect(add).toBeDisabled()

    await userEvent.type(screen.getByPlaceholderText('e.g. Doomscrolling'), 'x')
    expect(add).toBeEnabled()
  })

  it('calls `onAdd` with the typed name and clears the field', async () => {
    const { onAdd } = setup()
    const input = screen.getByPlaceholderText('e.g. Doomscrolling')

    await userEvent.type(input, 'Doomscrolling')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(onAdd).toHaveBeenCalledWith('Doomscrolling')
    expect(input).toHaveValue('')
  })

  it('submits with the Enter key', async () => {
    const { onAdd } = setup()

    await userEvent.type(screen.getByPlaceholderText('e.g. Doomscrolling'), 'Snacking{Enter}')

    expect(onAdd).toHaveBeenCalledWith('Snacking')
  })

  it('calls `onRemove` with the id of the clicked row', async () => {
    const { onRemove } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Video Games' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith('b')
  })
})
