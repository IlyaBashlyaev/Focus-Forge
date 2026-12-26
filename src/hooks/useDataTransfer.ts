import { useState } from 'react'
import { MAX_IMPORT_BYTES, buildExportRows, describeImport, parseImportCsv, planImport } from '../lib/dataTransfer'
import { toCsv } from '../lib/csv'
import { downloadTextFile } from '../lib/download'
import { localDateKey, localTimeKey } from '../lib/host'
import { PAUSE_SITES_KEY, readSites } from '../lib/pauseStorage'
import type { Addiction } from '../types'

export interface DataMessage {
  kind: 'success' | 'error'
  text: string
}

/**
 * Export and import of the addictions and the paused websites as a CSV file. The
 * addictions live in `localStorage` and belong to the caller; the websites are read from
 * and written to `chrome.storage.local`, so this works only inside the extension.
 */
export function useDataTransfer(
  addictions: Addiction[],
  replaceAddictions: (next: Addiction[]) => void,
) {
  const [message, setMessage] = useState<DataMessage | null>(null)

  const exportCsv = async () => {
    try {
      const rows = buildExportRows(addictions, await readSites())
      if (rows.length === 1) {
        setMessage({ kind: 'error', text: 'There is nothing to export yet.' })
        return
      }

      // One `Date` for both parts, so that a midnight in between cannot mix two days.
      const now = new Date()
      const filename = `focus-forge-data-${localDateKey(now)}-${localTimeKey(now)}.csv`
      downloadTextFile(filename, toCsv(rows))
      const count = rows.length - 1
      setMessage({ kind: 'success', text: `Exported ${count} ${count === 1 ? 'row' : 'rows'} to ${filename}.` })
    } catch {
      setMessage({ kind: 'error', text: 'The export failed. Please try again.' })
    }
  }

  const importFile = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ kind: 'error', text: 'The file is too large. Choose a CSV file below 1 MB.' })
      return
    }

    try {
      const parsed = parseImportCsv(await file.text())
      if (!parsed.ok) {
        setMessage({ kind: 'error', text: parsed.error })
        return
      }

      const plan = planImport(parsed.rows, addictions, await readSites())
      replaceAddictions(plan.addictions)
      await chrome.storage.local.set({ [PAUSE_SITES_KEY]: plan.sites })
      setMessage({ kind: 'success', text: describeImport(plan.summary) })
    } catch {
      setMessage({ kind: 'error', text: 'The import failed. Please check the file and try again.' })
    }
  }

  return { message, exportCsv, importFile }
}
