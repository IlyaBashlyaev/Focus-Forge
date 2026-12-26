import { expect, test } from './fixtures.ts'

test.describe('Popup shell and navigation', () => {
  test('`popup.html` shows the app in a 400x600 frame', async ({ context, extensionUrl }) => {
    const page = await context.newPage()
    await page.goto(extensionUrl('popup.html'))

    const frame = page.frameLocator('iframe')

    await expect(frame.getByRole('heading', { name: 'Focus Forge' })).toBeVisible()
    const box = await page.locator('iframe').boundingBox()
    expect(box?.width).toBe(400)
    expect(box?.height).toBe(600)
  })

  test('has two layers: groups on top, pages below', async ({ openApp }) => {
    const page = await openApp()

    await expect(page.getByRole('tablist', { name: 'Groups' }).getByRole('tab')).toHaveText([
      'Focus',
      'Tools',
      'Data',
    ])
    await expect(page.getByRole('tablist', { name: 'Focus' }).getByRole('tab')).toHaveText([
      'Focus Timer',
      'Addictions',
    ])

    await page.getByRole('tab', { name: 'Tools' }).click()

    await expect(page.getByRole('tablist', { name: 'Tools' }).getByRole('tab')).toHaveText([
      'Pause Websites',
      'Useful Videos',
    ])
  })

  test('remembers the last page of a group', async ({ openApp }) => {
    const page = await openApp()

    await page.getByRole('tab', { name: 'Addictions' }).click()
    await page.getByRole('tab', { name: 'Tools' }).click()
    await page.getByRole('tab', { name: 'Useful Videos' }).click()
    await page.getByRole('tab', { name: 'Focus', exact: true }).click()
    await expect(page.getByPlaceholder('e.g. Doomscrolling')).toBeVisible()

    await page.getByRole('tab', { name: 'Tools' }).click()
    await expect(page.getByText('Allow Focus Forge to load the Spotify content')).toBeVisible()
  })

  test('fits the popup width of 400 px on every page, even with long names', async ({ openApp }) => {
    const page = await openApp()
    // The width of the popup; a page wider than this would need a horizontal scrollbar.
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const longName = 'A rather long addiction name to test wrapping'

    await expect(page.getByText('01:00')).toBeVisible()
    expect(await overflow()).toBeLessThanOrEqual(0)

    await page.getByRole('tab', { name: 'Addictions' }).click()
    await page.getByPlaceholder('e.g. Doomscrolling').fill(longName)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText(longName, { exact: true })).toBeVisible()
    expect(await overflow()).toBeLessThanOrEqual(0)

    await page.getByRole('tab', { name: 'Tools' }).click()
    await expect(page.getByRole('textbox', { name: 'Website' })).toBeEnabled()
    await page.getByLabel('Feeds').selectOption({ label: longName })
    await page.getByRole('textbox', { name: 'Website' }).fill('a-very-long-subdomain.example-website.co.uk')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText('1 website', { exact: true })).toBeVisible()
    expect(await overflow()).toBeLessThanOrEqual(0)

    await page.getByRole('tab', { name: 'Useful Videos' }).click()
    await page.getByRole('button', { name: /10 min\./ }).click()
    expect(await overflow()).toBeLessThanOrEqual(0)

    await page.getByRole('tab', { name: 'Data' }).click()
    await expect(page.getByRole('toolbar', { name: 'Data' })).toBeVisible()
    expect(await overflow()).toBeLessThanOrEqual(0)
  })

  test('toggles the dark theme and remembers it', async ({ openApp }) => {
    const page = await openApp()
    const html = page.locator('html')
    const before = await html.evaluate((element) => element.classList.contains('dark'))

    await page.getByRole('button', { name: 'Toggle color theme' }).click()
    await expect(html).toHaveClass(before ? /^(?!.*\bdark\b).*$/ : /\bdark\b/)

    await page.reload()
    await expect(html).toHaveClass(before ? /^(?!.*\bdark\b).*$/ : /\bdark\b/)
  })

  test('uses the Inter font', async ({ openApp }) => {
    const page = await openApp()

    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily)

    expect(family).toContain('Inter Variable')
  })
})
