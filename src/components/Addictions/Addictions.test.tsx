import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createDataTransfer } from '../../test/sortable'
import { Addictions } from './Addictions'

const ADDICTIONS = [
  { id: 'a', name: 'Social Media' },
  { id: 'b', name: 'Video Games' },
]

function setup(addictions = ADDICTIONS) {
  const onAdd = vi.fn()
  const onRemove = vi.fn()
  const onMove = vi.fn()
  render(<Addictions addictions={addictions} onAdd={onAdd} onRemove={onRemove} onMove={onMove} />)
  return { onAdd, onRemove, onMove }
}

describe('Addictions', () => {
  it('lists every addiction', () => {
    setup()

    expect(screen.getByText('Social Media')).toBeInTheDocument()
    expect(screen.getByText('Video Games')).toBeInTheDocument()
    expect(screen.queryByText('No addictions tracked yet.')).not.toBeInTheDocument()
  })

  it('shows the number of addictions above the list', () => {
    setup()

    const count = screen.getByText('2 addictions')
    const list = screen.getByRole('list')
    expect(count.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('uses the singular for one addiction and the plural for none', () => {
    const { unmount } = render(
      <Addictions addictions={ADDICTIONS.slice(0, 1)} onAdd={vi.fn()} onRemove={vi.fn()} onMove={vi.fn()} />,
    )
    expect(screen.getByText('1 addiction')).toBeInTheDocument()
    unmount()

    setup([])
    expect(screen.getByText('0 addictions')).toBeInTheDocument()
  })

  it('announces a changed number politely', () => {
    setup()

    expect(screen.getByText('2 addictions')).toHaveAttribute('aria-live', 'polite')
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

  it('gives each row a handle that is named after the addiction', () => {
    setup()

    expect(screen.getByRole('button', { name: 'Reorder Social Media' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reorder Video Games' })).toBeInTheDocument()
  })

  it('calls `onMove` when a row is moved with the keyboard', async () => {
    const { onMove } = setup()

    screen.getByRole('button', { name: 'Reorder Social Media' }).focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(onMove).toHaveBeenCalledWith(0, 1)
  })

  it('calls `onMove` when a row is dropped on another one', () => {
    const { onMove } = setup()
    const [first, second] = screen.getAllByRole('listitem')

    const dataTransfer = createDataTransfer()
    fireEvent.dragStart(first, { dataTransfer })
    fireEvent.dragOver(second, { dataTransfer })
    fireEvent.drop(second, { dataTransfer })

    expect(onMove).toHaveBeenCalledWith(0, 1)
  })

  it('calls `onRemove` with the id of the clicked row', async () => {
    const { onRemove } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Video Games' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith('b')
  })
})
