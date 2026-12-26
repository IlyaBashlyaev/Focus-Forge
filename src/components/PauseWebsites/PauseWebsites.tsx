import { useChromeStorage } from '../../hooks/useChromeStorage'
import { usePauseSites } from '../../hooks/usePauseSites'
import { useSortable } from '../../hooks/useSortable'
import {
  DEFAULT_PAUSE_SETTINGS,
  PAUSE_RESISTED_KEY,
  PAUSE_SETTINGS_KEY,
  PAUSE_STATS_KEY,
  resolveSettings,
} from '../../lib/pauseStorage'
import type { Addiction, PauseSettings, PauseStats } from '../../types'
import { AddSiteForm } from './AddSiteForm'
import { PauseSettingsCard } from './PauseSettingsCard'
import { SiteRow } from './SiteRow'

interface PauseWebsitesProps {
  addictions: Addiction[]
}

export function PauseWebsites({ addictions }: PauseWebsitesProps) {
  const { sites, ready, addSite, changeAddiction, removeSite, moveSite } = usePauseSites()
  const sortable = useSortable(moveSite)
  const [storedSettings, setSettings] = useChromeStorage<PauseSettings>(
    PAUSE_SETTINGS_KEY,
    DEFAULT_PAUSE_SETTINGS,
  )
  const [stats] = useChromeStorage<PauseStats>(PAUSE_STATS_KEY, {})
  const [resisted] = useChromeStorage<number>(PAUSE_RESISTED_KEY, 0)

  const settings = resolveSettings(storedSettings)

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <AddSiteForm addictions={addictions} disabled={!ready} onAdd={addSite} />

      <div className="flex flex-col gap-2">
        {/* Not shown before the storage has answered, so that it never flashes "0 websites". */}
        {ready && (
          <p aria-live="polite" className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {sites.length} {sites.length === 1 ? 'website' : 'websites'}
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {sites.map((site, index) => (
            <SiteRow
              key={site.id}
              site={site}
              addictions={addictions}
              stats={stats[site.hostname]}
              sortable={sortable}
              index={index}
              count={sites.length}
              onChangeAddiction={changeAddiction}
              onRemove={removeSite}
            />
          ))}
          {ready && sites.length === 0 && (
            <li className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400 dark:border-slate-600">
              No websites yet. Add one and Focus Forge will ask you to pause before it opens.
            </li>
          )}
        </ul>
      </div>

      <PauseSettingsCard settings={settings} onChange={setSettings} />

      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        You went back {resisted} {resisted === 1 ? 'time' : 'times'} instead of continuing.
      </p>
    </div>
  )
}
