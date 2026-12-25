import { useState } from 'react'
import type { AddSiteResult } from '../../hooks/usePauseSites'
import type { Addiction } from '../../types'

interface AddSiteFormProps {
  addictions: Addiction[]
  disabled: boolean
  onAdd: (input: string, addictionId: string | null) => AddSiteResult
}

const FIELD_CLASS =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50'

export function AddSiteForm({ addictions, disabled, onAdd }: AddSiteFormProps) {
  const [input, setInput] = useState('')
  const [addictionId, setAddictionId] = useState('')
  const [error, setError] = useState('')

  const submit = (value: string) => {
    const result = onAdd(value, addictionId || null)
    if (result.ok) {
      setInput('')
      setError('')
    } else {
      setError(result.error)
    }
    return result.ok
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    submit(input)
  }

  const handleAddCurrent = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.url) {
      setError("The current tab can't be added.")
      return
    }
    submit(tab.url)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          disabled={disabled}
          onChange={(event) => {
            setInput(event.target.value)
            setError('')
          }}
          placeholder="e.g. youtube.com"
          aria-label="Website"
          aria-invalid={error !== ''}
          className={`${FIELD_CLASS} min-w-0 flex-1`}
        />
        <button
          type="submit"
          disabled={disabled || !input.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label className="flex min-w-0 items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span className="shrink-0">Feeds</span>
          <select
            value={addictionId}
            disabled={disabled}
            onChange={(event) => setAddictionId(event.target.value)}
            className={`${FIELD_CLASS} min-w-0 py-1 text-sm`}
          >
            <option value="">No addiction</option>
            {addictions.map((addiction) => (
              <option key={addiction.id} value={addiction.id}>
                {addiction.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddCurrent}
          className="shrink-0 text-sm font-medium text-blue-600 transition hover:text-blue-700 disabled:opacity-50 dark:text-blue-400 dark:hover:text-blue-300"
        >
          Add current site
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  )
}
