import { BYPASS_OPTIONS, WAIT_OPTIONS } from '../../lib/pauseStorage'
import type { PauseSettings } from '../../types'

interface PauseSettingsCardProps {
  settings: PauseSettings
  onChange: (settings: PauseSettings) => void
}

const SELECT_CLASS =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50'

function formatWait(seconds: number) {
  return seconds < 60 ? `${seconds} seconds` : `${seconds / 60} min`
}

export function PauseSettingsCard({ settings, onChange }: PauseSettingsCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">Pause is on</span>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Pause websites"
          onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
          className={`relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
            settings.enabled ? 'bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none inline-block h-[27px] w-[27px] rounded-full bg-white shadow-md ring-0 transition-transform duration-200 ease-in-out ${
              settings.enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
        Wait before continuing
        <select
          value={settings.waitSeconds}
          onChange={(event) => onChange({ ...settings, waitSeconds: Number(event.target.value) })}
          className={SELECT_CLASS}
        >
          {WAIT_OPTIONS.map((seconds) => (
            <option key={seconds} value={seconds}>
              {formatWait(seconds)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
        Site stays open for
        <select
          value={settings.bypassMinutes}
          onChange={(event) => onChange({ ...settings, bypassMinutes: Number(event.target.value) })}
          className={SELECT_CLASS}
        >
          {BYPASS_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} min
            </option>
          ))}
        </select>
      </label>
    </section>
  )
}
