import { describe, expect, it } from 'vitest'
import type { Addiction, PauseSite } from '../types'
import {
  CSV_COLUMNS,
  MAX_IMPORT_BYTES,
  buildExportCsv,
  buildExportRows,
  describeImport,
  parseImportCsv,
  planImport,
} from './dataTransfer'

const ADDICTIONS: Addiction[] = [
  { id: 'social', name: 'Social Media' },
  { id: 'games', name: 'Video Games' },
  { id: 'snacks', name: 'Snacking' },
]
const site = (id: string, hostname: string, addictionId: string | null = null): PauseSite => ({
  id,
  hostname,
  addictionId,
})

/** Ids `id-1`, `id-2`, ... so that the result of a plan can be compared exactly. */
function counter() {
  let n = 0
  return () => `id-${++n}`
}

describe('constants', () => {
  it('has the two columns in the order of the export', () => {
    expect(CSV_COLUMNS).toEqual(['domain', 'addiction'])
    expect(MAX_IMPORT_BYTES).toBe(1_000_000)
  })
})

describe('buildExportRows', () => {
  it('starts with the header', () => {
    expect(buildExportRows([], [])).toEqual([['domain', 'addiction']])
  })

  it('lists each website with the name of its addiction', () => {
    const rows = buildExportRows(ADDICTIONS, [
      site('1', 'youtube.com', 'social'),
      site('2', 'steam.com', 'games'),
    ])

    expect(rows.slice(1, 3)).toEqual([
      ['youtube.com', 'Social Media'],
      ['steam.com', 'Video Games'],
    ])
  })

  it('leaves the addiction empty for a website without one, or with a deleted one', () => {
    const rows = buildExportRows([], [site('1', 'a.com'), site('2', 'b.com', 'deleted')])

    expect(rows.slice(1)).toEqual([
      ['a.com', ''],
      ['b.com', ''],
    ])
  })

  it('adds a row with an empty domain for each addiction that has no website', () => {
    const rows = buildExportRows(ADDICTIONS, [site('1', 'youtube.com', 'social')])

    expect(rows).toEqual([
      ['domain', 'addiction'],
      ['youtube.com', 'Social Media'],
      ['', 'Video Games'],
      ['', 'Snacking'],
    ])
  })

  it('does not repeat an addiction that has several websites', () => {
    const rows = buildExportRows(ADDICTIONS.slice(0, 1), [
      site('1', 'youtube.com', 'social'),
      site('2', 'reddit.com', 'social'),
    ])

    expect(rows.slice(1)).toEqual([
      ['youtube.com', 'Social Media'],
      ['reddit.com', 'Social Media'],
    ])
  })

  it('does not change its inputs', () => {
    const addictions = structuredClone(ADDICTIONS)
    const sites = [site('1', 'youtube.com', 'social')]
    const before = structuredClone(sites)

    buildExportRows(addictions, sites)

    expect(addictions).toEqual(ADDICTIONS)
    expect(sites).toEqual(before)
  })
})

describe('buildExportCsv', () => {
  it('writes the rows as CSV', () => {
    expect(buildExportCsv(ADDICTIONS.slice(0, 2), [site('1', 'youtube.com', 'social')])).toBe(
      'domain,addiction\r\nyoutube.com,Social Media\r\n,Video Games\r\n',
    )
  })

  it('quotes a name that contains a comma', () => {
    expect(buildExportCsv([{ id: 'x', name: 'Cake, cookies' }], [])).toBe(
      'domain,addiction\r\n,"Cake, cookies"\r\n',
    )
  })
})

describe('parseImportCsv', () => {
  it('reads the rows below the header', () => {
    expect(parseImportCsv('domain,addiction\nyoutube.com,Social Media\n,Snacking\n')).toEqual({
      ok: true,
      rows: [
        { domain: 'youtube.com', addiction: 'Social Media' },
        { domain: '', addiction: 'Snacking' },
      ],
    })
  })

  it.each([
    ['DOMAIN,ADDICTION'],
    ['Domain,Addiction'],
    [' domain , addiction '],
    ['\uFEFFdomain,addiction'],
  ])('accepts the header %j in any letter case', (header) => {
    expect(parseImportCsv(`${header}\na.com,x`)).toEqual({
      ok: true,
      rows: [{ domain: 'a.com', addiction: 'x' }],
    })
  })

  it('accepts the columns in the other order', () => {
    expect(parseImportCsv('addiction,domain\nSocial Media,youtube.com')).toEqual({
      ok: true,
      rows: [{ domain: 'youtube.com', addiction: 'Social Media' }],
    })
  })

  it('accepts a file with a header only', () => {
    expect(parseImportCsv('domain,addiction\r\n')).toEqual({ ok: true, rows: [] })
  })

  it('treats a missing second field as empty', () => {
    expect(parseImportCsv('domain,addiction\na.com')).toEqual({
      ok: true,
      rows: [{ domain: 'a.com', addiction: '' }],
    })
  })

  it('rejects an empty file', () => {
    expect(parseImportCsv('')).toEqual({ ok: false, error: 'The file is empty.' })
    expect(parseImportCsv('\n\n')).toEqual({ ok: false, error: 'The file is empty.' })
  })

  it.each([
    ['a third column', 'domain,addiction,note'],
    ['a missing column', 'domain'],
    ['another column name', 'site,addiction'],
    ['a repeated column', 'domain,domain'],
    ['no header', 'youtube.com,Social Media'],
    ['a header split by a semicolon', 'domain;addiction'],
  ])('rejects %s in the header', (_label, header) => {
    expect(parseImportCsv(`${header}\na.com,x`)).toEqual({
      ok: false,
      error: 'The first row must contain exactly the two columns "domain" and "addiction".',
    })
  })

  it('rejects a row with more than two columns and names the row', () => {
    expect(parseImportCsv('domain,addiction\na.com,x\nb.com,y,z')).toEqual({
      ok: false,
      error: 'Only two columns are allowed, but row 3 has 3.',
    })
  })

  it('rejects text with an unclosed quote', () => {
    expect(parseImportCsv('domain,addiction\n"a.com,x')).toEqual({
      ok: false,
      error: 'A quoted value is not closed.',
    })
  })
})

describe('planImport', () => {
  it('adds each addiction name once, whatever the letter case', () => {
    const plan = planImport(
      [
        { domain: 'a.com', addiction: 'Doomscrolling' },
        { domain: 'b.com', addiction: 'doomscrolling' },
        { domain: '', addiction: ' DOOMSCROLLING ' },
        { domain: '', addiction: 'Reading news' },
      ],
      [],
      [],
      counter(),
    )

    expect(plan.addictions.map((addiction) => addiction.name)).toEqual([
      'Doomscrolling',
      'Reading news',
    ])
    expect(plan.summary.addictionsAdded).toBe(2)
  })

  it('does not add an addiction that exists already, and keeps its id and name', () => {
    const plan = planImport(
      [{ domain: 'youtube.com', addiction: 'social media' }],
      ADDICTIONS,
      [],
      counter(),
    )

    expect(plan.addictions).toEqual(ADDICTIONS)
    expect(plan.summary.addictionsAdded).toBe(0)
    expect(plan.sites[0].addictionId).toBe('social')
  })

  it('links each new website to the addiction of its row', () => {
    const plan = planImport(
      [
        { domain: 'youtube.com', addiction: 'Social Media' },
        { domain: 'tiktok.com', addiction: 'New one' },
        { domain: 'wikipedia.org', addiction: '' },
      ],
      ADDICTIONS,
      [],
      counter(),
    )

    expect(plan.sites).toEqual([
      { id: 'id-2', hostname: 'youtube.com', addictionId: 'social' },
      { id: 'id-3', hostname: 'tiktok.com', addictionId: 'id-1' },
      { id: 'id-4', hostname: 'wikipedia.org', addictionId: null },
    ])
  })

  it('normalizes unclean domains like the input of "Pause Websites"', () => {
    const plan = planImport(
      [
        { domain: 'https://youtube.com/', addiction: '' },
        { domain: 'HTTPS://www.Reddit.com/r/all?x=1', addiction: '' },
        { domain: ' www.news.example.org:8080/path ', addiction: '' },
      ],
      [],
      [],
      counter(),
    )

    expect(plan.sites.map((entry) => entry.hostname)).toEqual([
      'youtube.com',
      'reddit.com',
      'news.example.org',
    ])
  })

  it('counts and skips domains that are not websites, but still imports their addiction', () => {
    const plan = planImport(
      [
        { domain: 'localhost', addiction: 'Local' },
        { domain: '192.168.0.1', addiction: '' },
        { domain: 'not a domain', addiction: '' },
        { domain: 'ftp://files.example.com', addiction: '' },
      ],
      [],
      [],
      counter(),
    )

    expect(plan.sites).toEqual([])
    expect(plan.summary).toMatchObject({ sitesAdded: 0, skippedInvalid: 4, addictionsAdded: 1 })
    expect(plan.addictions.map((addiction) => addiction.name)).toEqual(['Local'])
  })

  it('skips a domain that is in the list already, also after normalizing', () => {
    const plan = planImport(
      [
        { domain: 'https://www.youtube.com/watch', addiction: 'Games' },
        { domain: 'steam.com', addiction: '' },
      ],
      [],
      [site('1', 'youtube.com', 'social')],
      counter(),
    )

    expect(plan.sites.map((entry) => entry.hostname)).toEqual(['youtube.com', 'steam.com'])
    expect(plan.sites[0]).toEqual(site('1', 'youtube.com', 'social'))
    expect(plan.summary).toMatchObject({ sitesAdded: 1, skippedDuplicate: 1 })
  })

  it('skips a subdomain that a listed parent covers, but not a parent of a listed subdomain', () => {
    const covered = planImport(
      [{ domain: 'music.youtube.com', addiction: '' }],
      [],
      [site('1', 'youtube.com')],
      counter(),
    )
    expect(covered.summary).toMatchObject({ sitesAdded: 0, skippedDuplicate: 1 })

    const parent = planImport(
      [{ domain: 'youtube.com', addiction: '' }],
      [],
      [site('1', 'music.youtube.com')],
      counter(),
    )
    expect(parent.summary).toMatchObject({ sitesAdded: 1, skippedDuplicate: 0 })
  })

  it('imports a domain that appears twice in the file once, with the first addiction', () => {
    const plan = planImport(
      [
        { domain: 'a.com', addiction: 'First' },
        { domain: 'www.a.com', addiction: 'Second' },
      ],
      [],
      [],
      counter(),
    )

    expect(plan.sites).toHaveLength(1)
    expect(plan.sites[0].addictionId).toBe(plan.addictions[0].id)
    expect(plan.summary.skippedDuplicate).toBe(1)
    expect(plan.addictions.map((addiction) => addiction.name)).toEqual(['First', 'Second'])
  })

  it('ignores rows that are empty in both columns', () => {
    const plan = planImport([{ domain: '  ', addiction: ' ' }], ADDICTIONS, [], counter())

    expect(plan.addictions).toEqual(ADDICTIONS)
    expect(plan.sites).toEqual([])
    expect(plan.summary).toEqual({
      addictionsAdded: 0,
      sitesAdded: 0,
      skippedInvalid: 0,
      skippedDuplicate: 0,
    })
  })

  it('keeps the existing lists first and does not change its inputs', () => {
    const addictions = structuredClone(ADDICTIONS)
    const sites = [site('1', 'youtube.com', 'social')]

    const plan = planImport([{ domain: 'a.com', addiction: 'New' }], addictions, sites, counter())

    expect(plan.addictions.slice(0, 3)).toEqual(ADDICTIONS)
    expect(plan.sites[0]).toEqual(sites[0])
    expect(addictions).toEqual(ADDICTIONS)
    expect(sites).toHaveLength(1)
  })

  it('generates ids with `crypto.randomUUID()` by default', () => {
    const plan = planImport([{ domain: 'a.com', addiction: 'New' }], [], [])

    expect(plan.sites[0].id).toMatch(/^[0-9a-f-]{36}$/)
    expect(plan.addictions[0].id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('reads back what `buildExportCsv` wrote', () => {
    const sites = [site('1', 'youtube.com', 'social'), site('2', 'steam.com')]
    const parsed = parseImportCsv(buildExportCsv(ADDICTIONS, sites))
    if (!parsed.ok) throw new Error(parsed.error)

    const plan = planImport(parsed.rows, [], [], counter())

    expect(plan.addictions.map((addiction) => addiction.name)).toEqual([
      'Social Media',
      'Video Games',
      'Snacking',
    ])
    expect(plan.sites.map((entry) => entry.hostname)).toEqual(['youtube.com', 'steam.com'])
    expect(plan.sites[0].addictionId).toBe('id-1')
    expect(plan.sites[1].addictionId).toBeNull()
  })
})

describe('describeImport', () => {
  const none = { addictionsAdded: 0, sitesAdded: 0, skippedInvalid: 0, skippedDuplicate: 0 }

  it('counts what was imported, with the singular and the plural', () => {
    expect(describeImport({ ...none, addictionsAdded: 1, sitesAdded: 1 })).toBe(
      'Imported 1 addiction and 1 website.',
    )
    expect(describeImport({ ...none, addictionsAdded: 2, sitesAdded: 0 })).toBe(
      'Imported 2 addictions and 0 websites.',
    )
  })

  it('says what was skipped and why', () => {
    expect(describeImport({ ...none, sitesAdded: 3, skippedDuplicate: 2, skippedInvalid: 1 })).toBe(
      'Imported 0 addictions and 3 websites. Skipped: 2 already in the list, 1 not a valid website.',
    )
    expect(describeImport({ ...none, skippedInvalid: 4 })).toBe(
      'Imported 0 addictions and 0 websites. Skipped: 4 not a valid website.',
    )
  })
})
