import type { Page } from '@playwright/test'
import fs from 'node:fs'
import { expect, stubWebsites, test } from './fixtures.ts'

async function openData(page: Page) {
  await page.getByRole('tab', { name: 'Data' }).click()
  await expect(page.getByRole('toolbar', { name: 'Data' })).toBeVisible()
}

async function importCsv(page: Page, csv: string, name = 'data.csv') {
  await openData(page)
  await page.getByLabel('CSV file to import').setInputFiles({
    name,
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
}

/** Click "Export" and return the name and the text of the downloaded file. */
async function exportCsv(page: Page) {
  await openData(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export' }).click(),
  ])
  const text = fs.readFileSync((await download.path())!, 'utf8')
  return { filename: download.suggestedFilename(), text }
}

async function addSite(page: Page, site: string, addiction?: string) {
  await page.getByRole('tab', { name: 'Tools' }).click()
  await page.getByRole('tab', { name: 'Pause Websites' }).click()
  await expect(page.getByRole('textbox', { name: 'Website' })).toBeEnabled()
  // The select keeps its last choice, so always set it.
  await page.getByLabel('Feeds').selectOption({ label: addiction ?? 'No addiction' })
  await page.getByRole('textbox', { name: 'Website' }).fill(site)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText(site, { exact: true })).toBeVisible()
}

async function addAddiction(page: Page, name: string) {
  await page.getByRole('tab', { name: 'Focus', exact: true }).click()
  await page.getByRole('tab', { name: 'Addictions' }).click()
  await page.getByPlaceholder('e.g. Doomscrolling').fill(name)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
}

test.describe('Data', () => {
  test('is the third tab, right of "Focus" and "Tools", with "Export" and "Import" below', async ({
    openApp,
  }) => {
    const page = await openApp()

    await expect(page.getByRole('tablist', { name: 'Groups' }).getByRole('tab')).toHaveText([
      'Focus',
      'Tools',
      'Data',
    ])

    await openData(page)

    await expect(page.getByRole('tab', { name: 'Data' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('toolbar', { name: 'Data' }).getByRole('button')).toHaveText([
      'Export',
      'Import',
    ])
  })

  test('explains the file format', async ({ openApp }) => {
    const page = await openApp()

    await openData(page)

    await expect(page.getByText(/exactly two columns/)).toBeVisible()
    await expect(page.getByText(/An addiction without a website has an empty/)).toBeVisible()
  })
})

test.describe('Data export', () => {
  test('downloads the websites with their addictions, then the addictions without a website', async ({
    openApp,
  }) => {
    const page = await openApp()
    await addSite(page, 'blocked.test', 'Video Games')
    await addSite(page, 'calm.test')
    await addAddiction(page, 'Snacking')

    const { filename, text } = await exportCsv(page)

    expect(filename).toMatch(/^focus-forge-data-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/)
    // The file starts with a byte order mark, so that spreadsheets read it as UTF-8.
    expect(text.replace(/^\uFEFF/, '')).toBe(
      [
        'domain,addiction',
        'blocked.test,Video Games',
        'calm.test,',
        ',Social Media',
        ',Snacking',
        '',
      ].join('\r\n'),
    )
    await expect(page.getByRole('status')).toContainText('Exported 4 rows to focus-forge-data-')
  })

  test('exports the two default addictions with an empty domain', async ({ openApp }) => {
    const page = await openApp()

    const { text } = await exportCsv(page)

    expect(text.replace(/^\uFEFF/, '')).toBe(
      'domain,addiction\r\n,Social Media\r\n,Video Games\r\n',
    )
  })

  test('says so when there is nothing to export', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    await page.getByRole('button', { name: 'Remove Social Media' }).click()
    await page.getByRole('button', { name: 'Remove Video Games' }).click()
    await openData(page)

    await page.getByRole('button', { name: 'Export' }).click()

    await expect(page.getByRole('status')).toHaveText('There is nothing to export yet.')
  })
})

test.describe('Data import', () => {
  test('imports each addiction name once and normalizes the domains', async ({ openApp }) => {
    const page = await openApp()

    await importCsv(
      page,
      [
        'domain,addiction',
        'https://youtube.com/,Doomscrolling',
        'HTTPS://www.Reddit.com/r/all?x=1,doomscrolling',
        'news.example.org,DOOMSCROLLING',
        ',Snacking',
        'steam.com,Video Games',
        '',
      ].join('\n'),
    )

    await expect(page.getByRole('status')).toHaveText(
      'Imported 2 addictions and 4 websites.',
    )

    // The addictions: each name once, and the existing "Video Games" is not repeated.
    await page.getByRole('tab', { name: 'Focus', exact: true }).click()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    await expect(page.getByText('Doomscrolling', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Snacking', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Video Games', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Social Media', { exact: true })).toHaveCount(1)
    await expect(page.getByRole('listitem')).toHaveCount(4)

    // The websites: cleaned up to domains and linked to their addictions.
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()
    for (const domain of ['youtube.com', 'reddit.com', 'news.example.org', 'steam.com']) {
      await expect(page.getByText(domain, { exact: true })).toBeVisible()
    }
    await expect(page.getByRole('combobox', { name: 'Addiction for reddit.com' })).toHaveValue(
      await page
        .getByRole('combobox', { name: 'Addiction for youtube.com' })
        .inputValue(),
    )
    await expect(
      page.getByRole('combobox', { name: 'Addiction for youtube.com' }).locator('option:checked'),
    ).toHaveText('Doomscrolling')
    await expect(
      page.getByRole('combobox', { name: 'Addiction for steam.com' }).locator('option:checked'),
    ).toHaveText('Video Games')
  })

  test('accepts the column names in any letter case and the columns in any order', async ({
    openApp,
  }) => {
    const page = await openApp()

    await importCsv(page, 'ADDICTION,Domain\nDoomscrolling,tiktok.com\n')

    await expect(page.getByRole('status')).toHaveText('Imported 1 addiction and 1 website.')
  })

  test('keeps what exists and skips websites that are in the list already', async ({ openApp }) => {
    const page = await openApp()
    await addSite(page, 'youtube.com')

    await importCsv(page, 'domain,addiction\nhttps://www.youtube.com/watch,Social Media\nsteam.com,\n')

    await expect(page.getByRole('status')).toHaveText(
      'Imported 0 addictions and 1 website. Skipped: 1 already in the list.',
    )
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()
    await expect(page.getByText('youtube.com', { exact: true })).toHaveCount(1)
    await expect(page.getByText('steam.com', { exact: true })).toBeVisible()
  })

  test('skips values that are not websites and says so', async ({ openApp }) => {
    const page = await openApp()

    await importCsv(page, 'domain,addiction\nlocalhost,\n192.168.0.1,\nnot a domain,\nsteam.com,\n')

    await expect(page.getByRole('status')).toHaveText(
      'Imported 0 addictions and 1 website. Skipped: 3 not a valid website.',
    )
  })

  test('refuses a file with other or more columns and changes nothing', async ({ openApp }) => {
    const page = await openApp()

    await importCsv(page, 'domain,addiction,notes\nsteam.com,Video Games,x\n')

    await expect(page.getByRole('status')).toHaveText(
      'The first row must contain exactly the two columns "domain" and "addiction".',
    )
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()
    await expect(page.getByText(/No websites yet/)).toBeVisible()
  })

  test('refuses a row with a third value and an empty file', async ({ openApp }) => {
    const page = await openApp()

    await importCsv(page, 'domain,addiction\nsteam.com,Video Games,extra\n')
    await expect(page.getByRole('status')).toHaveText(
      'Only two columns are allowed, but row 2 has 3.',
    )

    await page.getByLabel('CSV file to import').setInputFiles({
      name: 'empty.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(''),
    })
    await expect(page.getByRole('status')).toHaveText('The file is empty.')
  })

  test('can import the same file twice in a row', async ({ openApp }) => {
    const page = await openApp()
    const file = { name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from('domain,addiction\nsteam.com,\n') }
    await openData(page)

    await page.getByLabel('CSV file to import').setInputFiles(file)
    await expect(page.getByRole('status')).toHaveText('Imported 0 addictions and 1 website.')

    await page.getByLabel('CSV file to import').setInputFiles(file)
    await expect(page.getByRole('status')).toHaveText(
      'Imported 0 addictions and 0 websites. Skipped: 1 already in the list.',
    )
  })

  test('keeps the imported data after a reload', async ({ openApp }) => {
    const page = await openApp()
    await importCsv(page, 'domain,addiction\nsteam.com,Doomscrolling\n')
    await expect(page.getByRole('status')).toContainText('Imported 1 addiction and 1 website.')

    await page.reload()
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()

    await expect(page.getByText('steam.com', { exact: true })).toBeVisible()
  })

  test('pauses an imported website like one that was typed in', async ({ context, openApp }) => {
    await stubWebsites(context)
    const page = await openApp()
    await importCsv(page, 'domain,addiction\nhttps://www.blocked.test/some/page,\n')
    await expect(page.getByRole('status')).toContainText('Imported 0 addictions and 1 website.')

    const tab = await context.newPage()
    await tab.goto('https://blocked.test/video').catch(() => {})

    await expect(tab).toHaveURL(/friction\.html/)
    expect(new URL(tab.url()).searchParams.get('host')).toBe('blocked.test')
  })
})

test.describe('Data round trip', () => {
  test('an export can be imported again without changing anything', async ({ openApp }) => {
    const page = await openApp()
    await addSite(page, 'blocked.test', 'Video Games')
    await addAddiction(page, 'Snacking')
    const { text } = await exportCsv(page)

    await page.getByLabel('CSV file to import').setInputFiles({
      name: 'again.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(text),
    })

    await expect(page.getByRole('status')).toHaveText('Imported 0 addictions and 0 websites. Skipped: 1 already in the list.')
  })

  test('an export restores data that was deleted', async ({ openApp }) => {
    const page = await openApp()
    await addSite(page, 'blocked.test', 'Video Games')
    await addAddiction(page, 'Snacking')
    const { text } = await exportCsv(page)

    // Delete the website and all three addictions through the pages.
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()
    await page.getByRole('button', { name: 'Remove blocked.test' }).click()
    await expect(page.getByText(/No websites yet/)).toBeVisible()
    await page.getByRole('tab', { name: 'Focus', exact: true }).click()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    for (const name of ['Social Media', 'Video Games', 'Snacking']) {
      await page.getByRole('button', { name: `Remove ${name}` }).click()
    }
    await expect(page.getByText('No addictions tracked yet.')).toBeVisible()

    await importCsv(page, text)

    await expect(page.getByRole('status')).toHaveText('Imported 3 addictions and 1 website.')
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Pause Websites' }).click()
    await expect(
      page.getByRole('combobox', { name: 'Addiction for blocked.test' }).locator('option:checked'),
    ).toHaveText('Video Games')
  })
})
