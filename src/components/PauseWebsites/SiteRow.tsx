import { localDateKey } from '../../lib/host'
import type { Addiction, PauseSite, SiteStats } from '../../types'

interface SiteRowProps {
  site: PauseSite
  addictions: Addiction[]
  stats: SiteStats | undefined
  onChangeAddiction: (id: string, addictionId: string | null) => void
  onRemove: (id: string) => void
}

export function SiteRow({ site, addictions, stats, onChangeAddiction, onRemove }: SiteRowProps) {
  const today = stats && stats.lastDate === localDateKey() ? stats.today : 0
  const allTime = stats?.allTime ?? 0
  // A deleted addiction counts as "no addiction".
  const linkedId = addictions.some((addiction) => addiction.id === site.addictionId)
    ? site.addictionId
    : null

  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
          {site.hostname}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {today} today, {allTime} all-time
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <select
          value={linkedId ?? ''}
          onChange={(event) => onChangeAddiction(site.id, event.target.value || null)}
          aria-label={`Addiction for ${site.hostname}`}
          className="max-w-32 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">No addiction</option>
          {addictions.map((addiction) => (
            <option key={addiction.id} value={addiction.id}>
              {addiction.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onRemove(site.id)}
          aria-label={`Remove ${site.hostname}`}
          className="text-slate-400 transition hover:text-red-500"
        >
          &times;
        </button>
      </div>
    </li>
  )
}
