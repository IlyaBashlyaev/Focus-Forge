import { act, renderHook } from '@testing-library/react'
import type { DragEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createDataTransfer } from '../test/sortable'
import { useSortable } from './useSortable'

/** A drag event with the parts that the hook reads and writes. */
function dragEvent() {
  const dataTransfer = createDataTransfer()
  const event = { dataTransfer, preventDefault: vi.fn() }
  return { event: event as unknown as DragEvent<HTMLElement>, dataTransfer, preventDefault: event.preventDefault }
}

function setup() {
  const move = vi.fn()
  const view = renderHook(() => useSortable(move))
  const props = (index: number) => view.result.current.itemProps(index)
  return { ...view, move, props }
}

describe('useSortable', () => {
  it('makes each row draggable', () => {
    const { props } = setup()

    expect(props(0).draggable).toBe(true)
    expect(props(3).draggable).toBe(true)
  })

  it('starts without a dragged row', () => {
    const { result } = setup()

    expect(result.current.dragging).toBeNull()
    expect(result.current.over).toBeNull()
  })

  it('exposes `move`', () => {
    const { result, move } = setup()

    expect(result.current.move).toBe(move)
  })
})

describe('useSortable dragging', () => {
  it('sets up the drag as a move with data of a private type', () => {
    const { props } = setup()
    const { event, dataTransfer } = dragEvent()

    act(() => props(2).onDragStart(event))

    expect(dataTransfer.effectAllowed).toBe('move')
    expect(dataTransfer.getData('application/x-focus-forge-row')).toBe('2')
    // Not `text/plain`: a row dropped on a text field must not write text there.
    expect(dataTransfer.getData('text/plain')).toBe('')
  })

  it('marks the row as dragged only after the drag has started', () => {
    vi.useFakeTimers()
    const { result, props } = setup()

    act(() => props(1).onDragStart(dragEvent().event))
    expect(result.current.dragging).toBeNull()

    act(() => void vi.advanceTimersByTime(0))
    expect(result.current.dragging).toBe(1)
  })

  it('does not mark a row that was dropped before the timer ran', () => {
    vi.useFakeTimers()
    const { result, props } = setup()

    act(() => {
      props(1).onDragStart(dragEvent().event)
      props(1).onDragEnd()
    })
    act(() => void vi.advanceTimersByTime(0))

    expect(result.current.dragging).toBeNull()
  })

  it('allows a drop on another row and marks it as the target', () => {
    const { result, props } = setup()
    act(() => props(0).onDragStart(dragEvent().event))
    const over = dragEvent()

    act(() => props(2).onDragOver(over.event))

    expect(over.preventDefault).toHaveBeenCalled()
    expect(over.dataTransfer.dropEffect).toBe('move')
    expect(result.current.over).toBe(2)
  })

  it('ignores a drag that does not come from a row, for example a file', () => {
    const { result, props } = setup()
    const over = dragEvent()

    act(() => props(2).onDragOver(over.event))

    expect(over.preventDefault).not.toHaveBeenCalled()
    expect(result.current.over).toBeNull()
  })

  it('calls `move(from, to)` on a drop and resets', () => {
    vi.useFakeTimers()
    const { result, props, move } = setup()
    act(() => props(0).onDragStart(dragEvent().event))
    act(() => void vi.advanceTimersByTime(0))
    act(() => props(2).onDragOver(dragEvent().event))
    const drop = dragEvent()

    act(() => props(2).onDrop(drop.event))

    expect(move).toHaveBeenCalledTimes(1)
    expect(move).toHaveBeenCalledWith(0, 2)
    expect(drop.preventDefault).toHaveBeenCalled()
    expect(result.current.dragging).toBeNull()
    expect(result.current.over).toBeNull()
  })

  it('ignores a drop that does not come from a row', () => {
    const { props, move } = setup()
    const drop = dragEvent()

    act(() => props(1).onDrop(drop.event))

    expect(move).not.toHaveBeenCalled()
    expect(drop.preventDefault).not.toHaveBeenCalled()
  })

  it('only moves once per drag', () => {
    const { props, move } = setup()
    act(() => props(0).onDragStart(dragEvent().event))
    act(() => props(1).onDrop(dragEvent().event))

    act(() => props(2).onDrop(dragEvent().event))

    expect(move).toHaveBeenCalledTimes(1)
  })

  it('resets when the drag ends without a drop', () => {
    vi.useFakeTimers()
    const { result, props, move } = setup()
    act(() => props(0).onDragStart(dragEvent().event))
    act(() => void vi.advanceTimersByTime(0))
    act(() => props(1).onDragOver(dragEvent().event))

    act(() => props(0).onDragEnd())

    expect(move).not.toHaveBeenCalled()
    expect(result.current.dragging).toBeNull()
    expect(result.current.over).toBeNull()
  })
})
