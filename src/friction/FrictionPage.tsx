import { useEffect, useRef, useState } from 'react'
import { CircularProgress } from '../components/FocusTimer/CircularProgress'
import { ThemeToggle } from '../components/ThemeToggle'
import { useAddictions } from '../hooks/useAddictions'
import { useChromeStorage } from '../hooks/useChromeStorage'
import { usePauseSites } from '../hooks/usePauseSites'
import { useTheme } from '../hooks/useTheme'
import { hostOf, isSameOrSubdomain, localDateKey } from '../lib/host'
import {
  DEFAULT_PAUSE_SETTINGS,
  PAUSE_SETTINGS_KEY,
  PAUSE_STATS_KEY,
  incrementResisted,
  recordVisit,
  resolveSettings,
} from '../lib/pauseStorage'
import { formatTime } from '../lib/time'
import type { AllowMessage, PauseSettings, PauseStats } from '../types'

interface Visit {
  host: string
  target: string
}

/** Read and validate `?host=...&url=...`. Anything inconsistent is rejected. */
function parseVisit(search: string): Visit | null {
  const params = new URLSearchParams(search)
  const host = params.get('host')
  const target = params.get('url')
  if (!host || !target) return null

  const targetHost = hostOf(target)
  if (!targetHost || !isSameOrSubdomain(targetHost, host)) return null
  return { host, target }
}

export function FrictionPage() {
  const { theme, toggleTheme } = useTheme()
  const [visit] = useState(() => parseVisit(window.location.search))
  const { addictions } = useAddictions()
  const { sites, ready: sitesReady } = usePauseSites()
  const [storedSettings, , settingsReady] = useChromeStorage<PauseSettings>(
    PAUSE_SETTINGS_KEY,
    DEFAULT_PAUSE_SETTINGS,
  )
  const [stats] = useChromeStorage<PauseStats>(PAUSE_STATS_KEY, {})

  const counted = useRef(false)
  useEffect(() => {
    if (!visit || counted.current) return
    counted.current = true
    void recordVisit(visit.host)
  }, [visit])

  const settings = resolveSettings(storedSettings)
  const site = visit ? sites.find((entry) => entry.hostname === visit.host) : undefined
  const addiction = addictions.find((entry) => entry.id === site?.addictionId)
  const siteStats = visit ? stats[visit.host] : undefined
  const today = siteStats && siteStats.lastDate === localDateKey() ? siteStats.today : 0

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center gap-8 px-6 py-8">
        <header className="flex w-full items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-blue-600 dark:text-blue-400">Focus Forge</h1>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </header>

        <main className="flex w-full flex-1 flex-col items-center justify-center gap-8 pb-12 text-center">
          <h2 className="text-4xl font-semibold">Hold on a moment</h2>

          {!visit && (
            <p className="text-slate-600 dark:text-slate-300">
              This page needs a website from your pause list. Open one of those websites to see the
              pause.
            </p>
          )}

          {visit && (
            <>
              <div className="flex flex-col items-center gap-3">
                <p className="text-lg text-slate-600 dark:text-slate-300">
                  You are about to open <strong className="text-slate-900 dark:text-slate-50">{visit.host}</strong>
                </p>
                {addiction && (
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    Feeding: {addiction.name}
                  </span>
                )}
                <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Do nothing for a moment. The urge usually fades before the timer ends.
                </p>
              </div>

              {sitesReady && settingsReady && (
                <Countdown
                  waitSeconds={settings.waitSeconds}
                  bypassMinutes={settings.bypassMinutes}
                  visit={visit}
                />
              )}

              {siteStats && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Paused <strong>{today}</strong> {today === 1 ? 'time' : 'times'} today (
                  {siteStats.allTime} all-time).
                </p>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}

interface CountdownProps {
  waitSeconds: number
  bypassMinutes: number
  visit: Visit
}

function Countdown({ waitSeconds, bypassMinutes, visit }: CountdownProps) {
  const [startedAt] = useState(() => Date.now())
  const [now, setNow] = useState(startedAt)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const remaining = Math.max(0, Math.ceil((startedAt + waitSeconds * 1000 - now) / 1000))
  const done = remaining === 0
  const progress = (waitSeconds - remaining) / waitSeconds
  // While waiting, the ring already moves toward the next second (see `CircularProgress`).
  const nextProgress = done ? undefined : (waitSeconds - remaining + 1) / waitSeconds

  useEffect(() => {
    if (done) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [done])

  useEffect(() => {
    if (done) new Audio('/sounds/timer_finish.wav').play().catch(() => {})
  }, [done])

  const handleGoBack = async () => {
    setBusy(true)
    await incrementResisted()

    if (window.history.length > 1) {
      window.history.back()
      return
    }

    // No page to go back to: close this tab, unless it is the only one in the window.
    const [tabs, current] = await Promise.all([
      chrome.tabs.query({ currentWindow: true }),
      chrome.tabs.getCurrent(),
    ])
    if (tabs.length > 1 && current?.id !== undefined) {
      await chrome.tabs.remove(current.id)
    } else {
      await chrome.tabs.update({ url: 'chrome://newtab' })
    }
  }

  const handleContinue = async () => {
    setBusy(true)
    setError('')
    const message: AllowMessage = { type: 'ALLOW', host: visit.host, minutes: bypassMinutes }
    const response = (await chrome.runtime.sendMessage(message)) as { ok?: boolean } | undefined

    if (response?.ok) {
      window.location.replace(visit.target)
    } else {
      setError('Could not unlock this website. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-8">
      <CircularProgress progress={progress} nextProgress={nextProgress} size={240}>
        <span className="font-mono text-5xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {formatTime(remaining)}
        </span>
      </CircularProgress>

      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={handleGoBack}
          className="rounded-full bg-blue-600 px-6 py-3 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          &larr; Go back
        </button>
        <button
          type="button"
          disabled={!done || busy}
          onClick={handleContinue}
          className="rounded-full border border-slate-300 px-6 py-3 font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:disabled:hover:bg-transparent"
        >
          {done
            ? `Continue for ${bypassMinutes} minutes`
            : `Continue in ${remaining} ${remaining === 1 ? 'second' : 'seconds'}`}
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
