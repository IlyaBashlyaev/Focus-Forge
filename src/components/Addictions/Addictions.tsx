import { useState } from 'react'
import { useSortable } from '../../hooks/useSortable'
import type { Addiction } from '../../types'
import { SortableItem } from '../SortableItem'

interface AddictionsProps {
  addictions: Addiction[]
  onAdd: (name: string) => void
  onRemove: (id: string) => void
  /** Move the addiction at index `from` to index `to`. */
  onMove: (from: number, to: number) => void
}

export function Addictions({ addictions, onAdd, onRemove, onMove }: AddictionsProps) {
  const [name, setName] = useState('')
  const sortable = useSortable(onMove)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    onAdd(name)
    setName('')
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Doomscrolling"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <p aria-live="polite" className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {addictions.length} {addictions.length === 1 ? 'addiction' : 'addictions'}
        </p>

        <ul className="flex flex-col gap-2">
          {addictions.map((addiction, index) => (
            <SortableItem
              key={addiction.id}
              sortable={sortable}
              index={index}
              count={addictions.length}
              label={addiction.name}
              actions={
                <button
                  type="button"
                  onClick={() => onRemove(addiction.id)}
                  aria-label={`Remove ${addiction.name}`}
                  className="text-slate-400 transition hover:text-red-500"
                >
                  &times;
                </button>
              }
            >
              <span className="truncate text-slate-800 dark:text-slate-100">{addiction.name}</span>
            </SortableItem>
          ))}
          {addictions.length === 0 && (
            <li className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400 dark:border-slate-600">
              No addictions tracked yet.
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
