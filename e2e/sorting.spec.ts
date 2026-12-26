import type { Page } from '@playwright/test'
import fs from 'node:fs'
import { expect, test } from './fixtures.ts'

/** The texts of the main labels of the rows of the list, in the order shown. */
const labels = (page: Page, firstSelector: string) =>
  page.locator(`ul > li ${firstSelector}`).allTextContents()

async function openAddictions(page: Page) {
  await page.getByRole('tab', { name: 'Addictions' }).click()
  await expect(page.getByRole('button', { name: 'Reorder Social Media' })).toBeVisible()
}

async function addAddictions(page: Page, ...names: string[]) {
  for (const name of names) {
    await page.getByPlaceholder('e.g. Doomscrolling').fill(name)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText(name, { exact: true })).toBeVisible()
  }
}

async function openPauseWebsites(page: Page) {
  await page.getByRole('tab', { name: 'Tools' }).click()
  await page.getByRole('tab', { name: 'Pause Websites' }).click()
  await expect(page.getByRole('textbox', { name: 'Website' })).toBeEnabled()
}

async function addSites(page: Page, ...sites: string[]) {
  for (const site of sites) {
    await page.getByRole('textbox', { name: 'Website' }).fill(site)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText(site, { exact: true })).toBeVisible()
  }
}

const addictionNames = (page: Page) => labels(page, 'span.truncate')
const siteNames = (page: Page) => labels(page, 'span.font-medium')

test.describe('Sorting the addictions', () => {
  test('moves an addiction with the mouse', async ({ openApp }) => {
    const page = await openApp()
    await openAddictions(page)
    await addAddictions(page, 'Snacking')
    expect(await addictionNames(page)).toEqual(['Social Media', 'Video Games', 'Snacking'])

    await page
      .getByRole('listitem')
      .filter({ hasText: 'Snacking' })
      .dragTo(page.getByRole('listitem').filter({ hasText: 'Social Media' }))

    await expect.poll(() => addictionNames(page)).toEqual(['Snacking', 'Social Media', 'Video Games'])
  })

  test('moves an addiction with the keyboard and keeps the focus on the handle', async ({
    openApp,
  }) => {
    const page = await openApp()
    await openAddictions(page)
    const handle = page.getByRole('button', { name: 'Reorder Social Media' })

    await handle.focus()
    await page.keyboard.press('ArrowDown')

    await expect.poll(() => addictionNames(page)).toEqual(['Video Games', 'Social Media'])
    await expect(handle).toBeFocused()

    await page.keyboard.press('ArrowUp')
    await expect.poll(() => addictionNames(page)).toEqual(['Social Media', 'Video Games'])
  })

  test('stops at the ends of the list', async ({ openApp }) => {
    const page = await openApp()
    await openAddictions(page)

    await page.getByRole('button', { name: 'Reorder Social Media' }).focus()
    await page.keyboard.press('ArrowUp')
    await page.getByRole('button', { name: 'Reorder Video Games' }).focus()
    await page.keyboard.press('ArrowDown')

    expect(await addictionNames(page)).toEqual(['Social Media', 'Video Games'])
  })

  test('keeps the order after a reload', async ({ openApp }) => {
    const page = await openApp()
    await openAddictions(page)
    await addAddictions(page, 'Snacking')
    await page.getByRole('button', { name: 'Reorder Snacking' }).focus()
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect.poll(() => addictionNames(page)).toEqual(['Snacking', 'Social Media', 'Video Games'])

    await page.reload()
    await openAddictions(page)

    expect(await addictionNames(page)).toEqual(['Snacking', 'Social Media', 'Video Games'])
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('focus-forge-addictions')!).map((a: { name: string }) => a.name),
    )
    expect(stored).toEqual(['Snacking', 'Social Media', 'Video Games'])
  })

  test('is followed by the select of the Focus Timer', async ({ openApp }) => {
    const page = await openApp()
    await openAddictions(page)
    await page.getByRole('button', { name: 'Reorder Social Media' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => addictionNames(page)).toEqual(['Video Games', 'Social Media'])

    await page.getByRole('tab', { name: 'Focus Timer' }).click()

    await expect(page.getByLabel('Addiction to be prevented').locator('option')).toHaveText([
      'Video Games',
      'Social Media',
    ])
    await expect(page.getByText('resisting Video Games')).toBeVisible()
  })
})

test.describe('Sorting the paused websites', () => {
  test('moves a website with the mouse', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await addSites(page, 'one.test', 'two.test', 'three.test')

    await page
      .getByRole('listitem')
      .filter({ hasText: 'three.test' })
      .dragTo(page.getByRole('listitem').filter({ hasText: 'one.test' }))

    await expect.poll(() => siteNames(page)).toEqual(['three.test', 'one.test', 'two.test'])
  })

  test('moves a website with the keyboard', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await addSites(page, 'one.test', 'two.test', 'three.test')
    const handle = page.getByRole('button', { name: 'Reorder one.test' })

    await handle.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')

    await expect.poll(() => siteNames(page)).toEqual(['two.test', 'three.test', 'one.test'])
    await expect(handle).toBeFocused()
  })

  test('keeps the order after a reload', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await addSites(page, 'one.test', 'two.test', 'three.test')
    await page.getByRole('button', { name: 'Reorder three.test' }).focus()
    await page.keyboard.press('ArrowUp')
    await expect.poll(() => siteNames(page)).toEqual(['one.test', 'three.test', 'two.test'])

    await page.reload()
    await openPauseWebsites(page)

    await expect(page.getByText('one.test', { exact: true })).toBeVisible()
    expect(await siteNames(page)).toEqual(['one.test', 'three.test', 'two.test'])
  })

  test('keeps the addiction of a website that moves', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await page.getByLabel('Feeds').selectOption({ label: 'Video Games' })
    await addSites(page, 'one.test')
    await page.getByLabel('Feeds').selectOption({ label: 'No addiction' })
    await addSites(page, 'two.test')

    await page.getByRole('button', { name: 'Reorder one.test' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => siteNames(page)).toEqual(['two.test', 'one.test'])

    await expect(
      page.getByRole('combobox', { name: 'Addiction for one.test' }).locator('option:checked'),
    ).toHaveText('Video Games')
  })

  test('is followed by the export', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await addSites(page, 'one.test', 'two.test')
    await page.getByRole('button', { name: 'Reorder one.test' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => siteNames(page)).toEqual(['two.test', 'one.test'])

    await page.getByRole('tab', { name: 'Data' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export' }).click(),
    ])
    const text = fs.readFileSync((await download.path())!, 'utf8').replace(/^\uFEFF/, '')

    expect(text.split('\r\n').slice(0, 3)).toEqual(['domain,addiction', 'two.test,', 'one.test,'])
  })
})
