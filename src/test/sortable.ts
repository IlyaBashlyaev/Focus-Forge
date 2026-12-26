import { vi } from 'vitest'
import type { Sortable } from '../hooks/useSortable'

/** jsdom has no `DataTransfer`; this is enough for the drag events of a sortable list. */
export function createDataTransfer() {
  const data = new Map<string, string>()
  return {
    effectAllowed: 'uninitialized',
    dropEffect: 'none',
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    data,
  }
}

/**
 * A `Sortable` for tests of a row or a list: it is not draggable by itself and only
 * records the calls of `move`. Override `dragging` and `over` to test the styling.
 */
export function createSortable(overrides: Partial<Sortable> = {}): Sortable {
  return {
    itemProps: () => ({
      draggable: true,
      onDragStart: () => {},
      onDragOver: () => {},
      onDrop: () => {},
      onDragEnd: () => {},
    }),
    dragging: null,
    over: null,
    move: vi.fn(),
    ...overrides,
  }
}
