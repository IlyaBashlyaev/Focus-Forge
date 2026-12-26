import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Sortable } from '../hooks/useSortable'
import { createDataTransfer, createSortable } from '../test/sortable'
import { SortableItem } from './SortableItem'

function setup(options: { index?: number; count?: number; sortable?: Partial<Sortable> } = {}) {
  const sortable = createSortable(options.sortable)
  render(
    <ul>
      <SortableItem
        sortable={sortable}
        index={options.index ?? 1}
        count={options.count ?? 3}
        label="Video Games"
        actions={<button type="button">Remove</button>}
      >
        <span>Main content</span>
      </SortableItem>
    </ul>,
  )
  return { sortable, handle: screen.getByRole('button', { name: 'Reorder Video Games' }) }
}

describe('SortableItem', () => {
  it('renders the content, the actions and a handle named after the label', () => {
    const { handle } = setup()

    expect(screen.getByText('Main content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
    expect(handle).toHaveAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown')
    expect(handle).toHaveAttribute('title', expect.stringContaining('Drag to reorder'))
  })

  it('is a draggable list item', () => {
    setup()

    expect(screen.getByRole('listitem')).toHaveAttribute('draggable', 'true')
  })

  it('passes the position to `itemProps` and wires its drag events', () => {
    const onDragStart = vi.fn()
    const itemProps = vi.fn(() => ({
      draggable: true as const,
      onDragStart,
      onDragOver: () => {},
      onDrop: () => {},
      onDragEnd: () => {},
    }))
    setup({ index: 2, sortable: { itemProps } })

    fireEvent.dragStart(screen.getByRole('listitem'), { dataTransfer: createDataTransfer() })

    expect(itemProps).toHaveBeenCalledWith(2)
    expect(onDragStart).toHaveBeenCalledTimes(1)
  })
})

describe('SortableItem keyboard', () => {
  it('moves the row up with the arrow key up', async () => {
    const { sortable, handle } = setup({ index: 1, count: 3 })

    handle.focus()
    await userEvent.keyboard('{ArrowUp}')

    expect(sortable.move).toHaveBeenCalledWith(1, 0)
  })

  it('moves the row down with the arrow key down', async () => {
    const { sortable, handle } = setup({ index: 1, count: 3 })

    handle.focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(sortable.move).toHaveBeenCalledWith(1, 2)
  })

  it('does not move the first row up or the last row down', async () => {
    const first = setup({ index: 0, count: 3 })
    first.handle.focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(first.sortable.move).not.toHaveBeenCalled()
  })

  it('does not move the last row down', async () => {
    const { sortable, handle } = setup({ index: 2, count: 3 })

    handle.focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(sortable.move).not.toHaveBeenCalled()
  })

  it('ignores other keys', async () => {
    const { sortable, handle } = setup()

    handle.focus()
    await userEvent.keyboard('a{ArrowLeft}{ArrowRight}')

    expect(sortable.move).not.toHaveBeenCalled()
  })

  it('does not scroll the page with the arrow keys', () => {
    const { handle } = setup()

    const notPrevented = fireEvent.keyDown(handle, { key: 'ArrowDown' })

    expect(notPrevented).toBe(false)
  })

  it('keeps the focus on the handle after the move', async () => {
    const { handle } = setup()

    handle.focus()
    await userEvent.keyboard('{ArrowDown}')

    await waitFor(() => expect(handle).toHaveFocus())
  })
})

describe('SortableItem styling', () => {
  it('dims the row that is dragged', () => {
    setup({ index: 1, sortable: { dragging: 1 } })

    expect(screen.getByRole('listitem')).toHaveClass('opacity-40')
  })

  it('marks the row below the pointer as the target', () => {
    setup({ index: 1, sortable: { dragging: 0, over: 1 } })

    expect(screen.getByRole('listitem')).toHaveClass('ring-2')
    expect(screen.getByRole('listitem')).not.toHaveClass('opacity-40')
  })

  it('does not mark the dragged row itself as the target', () => {
    setup({ index: 1, sortable: { dragging: 1, over: 1 } })

    expect(screen.getByRole('listitem')).not.toHaveClass('ring-2')
  })

  it('does not mark a row as the target when nothing is dragged', () => {
    setup({ index: 1, sortable: { dragging: null, over: 1 } })

    expect(screen.getByRole('listitem')).not.toHaveClass('ring-2')
  })

  it('looks normal in rest', () => {
    setup()

    const row = screen.getByRole('listitem')
    expect(row).not.toHaveClass('opacity-40')
    expect(row).not.toHaveClass('ring-2')
  })
})
