import { useRef, useState, type DragEvent } from 'react'

/** A private type, so that a row dropped on a text field does not insert text there. */
const DRAG_TYPE = 'application/x-focus-forge-row'

/**
 * Drag and drop for the rows of a list. Give each row the props of `itemProps(index)` and
 * the hook calls `move(from, to)` when a row is dropped on another one. `dragging` and
 * `over` are the indexes of the row that is dragged and of the row below the pointer, for
 * styling.
 */
export function useSortable(move: (from: number, to: number) => void) {
  // The index is also kept in a ref, because an event handler must see it at once.
  const draggingRef = useRef<number | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)

  const reset = () => {
    draggingRef.current = null
    setDragging(null)
    setOver(null)
  }

  const itemProps = (index: number) => ({
    draggable: true,

    onDragStart: (event: DragEvent<HTMLElement>) => {
      draggingRef.current = index
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData(DRAG_TYPE, String(index))
      // Chrome cancels a drag if the row is restyled in the same tick that it starts.
      setTimeout(() => {
        if (draggingRef.current === index) setDragging(index)
      }, 0)
    },

    onDragOver: (event: DragEvent<HTMLElement>) => {
      // Ignore everything that is not one of our rows, for example a file from the desktop.
      if (draggingRef.current === null) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      setOver(index)
    },

    onDrop: (event: DragEvent<HTMLElement>) => {
      const from = draggingRef.current
      if (from === null) return
      event.preventDefault()
      move(from, index)
      reset()
    },

    onDragEnd: reset,
  })

  return { itemProps, dragging, over, move }
}

export type Sortable = ReturnType<typeof useSortable>
