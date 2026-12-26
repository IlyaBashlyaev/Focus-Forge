import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { Sortable } from '../hooks/useSortable'

interface SortableItemProps {
  sortable: Sortable
  index: number
  /** Number of rows in the list, so that the arrow keys stop at the ends. */
  count: number
  /** What the row is called, for the screen reader: "Reorder <label>". */
  label: string
  /** The main content of the row, next to the handle. */
  children: ReactNode
  /** The controls at the right end of the row. */
  actions: ReactNode
}

/**
 * One row of a list that the user can order. It can be dragged, and its handle also works
 * with the keyboard: with the handle focused, the arrow keys up and down move the row.
 */
export function SortableItem({ sortable, index, count, label, children, actions }: SortableItemProps) {
  const { itemProps, dragging, over, move } = sortable
  const handle = useRef<HTMLButtonElement>(null)

  const isDragged = dragging === index
  const isTarget = dragging !== null && over === index && !isDragged

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (step === 0) return

    event.preventDefault()
    const target = index + step
    if (target < 0 || target >= count) return
    move(index, target)
    // The row is moved in the DOM, which may drop the focus; take it back.
    requestAnimationFrame(() => handle.current?.focus())
  }

  return (
    <li
      {...itemProps(index)}
      className={`flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2 transition dark:border-slate-700 dark:bg-slate-800 ${
        isDragged ? 'opacity-40' : ''
      } ${isTarget ? 'ring-2 ring-blue-400 dark:ring-blue-500' : ''}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          ref={handle}
          type="button"
          aria-label={`Reorder ${label}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          title="Drag to reorder, or use the up and down arrow keys"
          onKeyDown={handleKeyDown}
          className="shrink-0 cursor-grab rounded text-slate-400 transition hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none active:cursor-grabbing dark:hover:text-slate-200"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <circle cx="7" cy="5" r="1.5" />
            <circle cx="13" cy="5" r="1.5" />
            <circle cx="7" cy="10" r="1.5" />
            <circle cx="13" cy="10" r="1.5" />
            <circle cx="7" cy="15" r="1.5" />
            <circle cx="13" cy="15" r="1.5" />
          </svg>
        </button>
        {children}
      </div>
      {actions}
    </li>
  )
}
