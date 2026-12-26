import type { Addiction, PauseSite } from '../types'
import { CsvError, parseCsv, toCsv } from './csv'
import { isSameOrSubdomain, normalizeHost } from './host'

/** The only two columns of the CSV file, in the order of the export. */
export const CSV_COLUMNS = ['domain', 'addiction'] as const

/** Larger files are refused; a list of websites is far smaller than this. */
export const MAX_IMPORT_BYTES = 1_000_000

export interface ImportRow {
  domain: string
  addiction: string
}

export type ParseResult = { ok: true; rows: ImportRow[] } | { ok: false; error: string }

export interface ImportSummary {
  addictionsAdded: number
  sitesAdded: number
  /** Rows whose domain is not a usable website, such as `localhost` or an IP address. */
  skippedInvalid: number
  /** Rows whose domain is already in the list, or covered by a listed parent domain. */
  skippedDuplicate: number
}

export interface ImportPlan {
  addictions: Addiction[]
  sites: PauseSite[]
  summary: ImportSummary
}

/**
 * The rows of the export: first one row per paused website (with the name of its
 * addiction, or empty), then one row with an empty domain for every addiction that has
 * no website.
 */
export function buildExportRows(addictions: Addiction[], sites: PauseSite[]): string[][] {
  const nameById = new Map(addictions.map((addiction) => [addiction.id, addiction.name]))
  const usedIds = new Set<string>()
  const rows: string[][] = [[...CSV_COLUMNS]]

  for (const site of sites) {
    const name = site.addictionId ? nameById.get(site.addictionId) : undefined
    if (site.addictionId && name !== undefined) usedIds.add(site.addictionId)
    rows.push([site.hostname, name ?? ''])
  }
  for (const addiction of addictions) {
    if (!usedIds.has(addiction.id)) rows.push(['', addiction.name])
  }
  return rows
}

export function buildExportCsv(addictions: Addiction[], sites: PauseSite[]): string {
  return toCsv(buildExportRows(addictions, sites))
}

/**
 * Read an import file. The first row must name exactly the columns `domain` and
 * `addiction`, in any order and in any letter case; no other column is allowed.
 */
export function parseImportCsv(text: string): ParseResult {
  let records: string[][]
  try {
    records = parseCsv(text)
  } catch (error) {
    if (error instanceof CsvError) return { ok: false, error: error.message }
    throw error
  }
  if (records.length === 0) return { ok: false, error: 'The file is empty.' }

  const header = records[0].map((cell) => cell.trim().toLowerCase())
  const domainIndex = header.indexOf('domain')
  const addictionIndex = header.indexOf('addiction')
  if (header.length !== 2 || domainIndex === -1 || addictionIndex === -1) {
    return {
      ok: false,
      error: 'The first row must contain exactly the two columns "domain" and "addiction".',
    }
  }

  const rows: ImportRow[] = []
  for (const [index, record] of records.slice(1).entries()) {
    if (record.length > 2) {
      return {
        ok: false,
        error: `Only two columns are allowed, but row ${index + 2} has ${record.length}.`,
      }
    }
    rows.push({ domain: record[domainIndex] ?? '', addiction: record[addictionIndex] ?? '' })
  }
  return { ok: true, rows }
}

/**
 * Merge the rows into the current lists, without changing the inputs. Addictions come
 * first: every name is added once (letter case is ignored, and names that exist already
 * are kept). Then the domains: each is normalized like the input of "Pause Websites",
 * linked to the addiction of its row, and skipped if it is invalid or already listed.
 */
export function planImport(
  rows: ImportRow[],
  addictions: Addiction[],
  sites: PauseSite[],
  makeId: () => string = () => crypto.randomUUID(),
): ImportPlan {
  const nextAddictions = [...addictions]
  const idByName = new Map(addictions.map((addiction) => [addiction.name.toLowerCase(), addiction.id]))
  let addictionsAdded = 0

  for (const row of rows) {
    const name = row.addiction.trim()
    if (!name || idByName.has(name.toLowerCase())) continue
    const addiction = { id: makeId(), name }
    nextAddictions.push(addiction)
    idByName.set(name.toLowerCase(), addiction.id)
    addictionsAdded++
  }

  const nextSites = [...sites]
  let sitesAdded = 0
  let skippedInvalid = 0
  let skippedDuplicate = 0

  for (const row of rows) {
    if (!row.domain.trim()) continue

    const hostname = normalizeHost(row.domain)
    if (!hostname) {
      skippedInvalid++
      continue
    }
    if (nextSites.some((site) => isSameOrSubdomain(hostname, site.hostname))) {
      skippedDuplicate++
      continue
    }

    const name = row.addiction.trim().toLowerCase()
    nextSites.push({ id: makeId(), hostname, addictionId: (name && idByName.get(name)) || null })
    sitesAdded++
  }

  return {
    addictions: nextAddictions,
    sites: nextSites,
    summary: { addictionsAdded, sitesAdded, skippedInvalid, skippedDuplicate },
  }
}

function count(amount: number, singular: string, plural = `${singular}s`) {
  return `${amount} ${amount === 1 ? singular : plural}`
}

/** The sentence that tells the user what an import did. */
export function describeImport(summary: ImportSummary): string {
  const { addictionsAdded, sitesAdded, skippedInvalid, skippedDuplicate } = summary
  let text = `Imported ${count(addictionsAdded, 'addiction')} and ${count(sitesAdded, 'website')}.`

  const skipped: string[] = []
  if (skippedDuplicate > 0) skipped.push(`${skippedDuplicate} already in the list`)
  if (skippedInvalid > 0) skipped.push(`${skippedInvalid} not a valid website`)
  if (skipped.length > 0) text += ` Skipped: ${skipped.join(', ')}.`
  return text
}
