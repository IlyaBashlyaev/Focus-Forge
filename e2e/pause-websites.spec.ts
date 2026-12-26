import type { BrowserContext, Page } from '@playwright/test'
import { expect, ringFraction, stubWebsites, test } from './fixtures.ts'

const FRICTION_URL = /friction\.html/

// `expect(tab).toHaveURL` is used instead of `tab.waitForURL`, because `waitForURL`
// fails with `net::ERR_ABORTED` when the extension aborts the original navigation.

async function openPauseWebsites(page: Page) {
  await page.getByRole('tab', { name: 'Tools' }).click()
  await expect(page.getByRole('tab', { name: 'Pause Websites' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  // The form is disabled until `chrome.storage` has answered.
  await expect(page.getByRole('textbox', { name: 'Website' })).toBeEnabled()
}

async function addSite(page: Page, site: string) {
  await page.getByRole('textbox', { name: 'Website' }).fill(site)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

/** Open `url` in a new tab. The extension may redirect it, which aborts the navigation. */
async function openTab(context: BrowserContext, url: string) {
  const tab = await context.newPage()
  await tab.goto(url).catch(() => {})
  return tab
}

test.describe('Pause Websites page', () => {
  test('is the first page of "Tools", before "Useful Videos"', async ({ openApp }) => {
    const page = await openApp()

    await page.getByRole('tab', { name: 'Tools' }).click()

    const pages = page.getByRole('tablist', { name: 'Tools' }).getByRole('tab')
    await expect(pages).toHaveText(['Pause Websites', 'Useful Videos'])
  })

  test('starts empty, with the documented defaults', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await expect(page.getByText(/No websites yet/)).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Pause websites' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(page.getByLabel('Wait before continuing')).toHaveValue('5')
    await expect(page.getByLabel('Site stays open for')).toHaveValue('10')
    await expect(page.getByText('You went back 0 times instead of continuing.')).toBeVisible()
  })

  test('offers the documented time ranges', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await expect(page.getByLabel('Wait before continuing').locator('option')).toHaveText([
      '5 s',
      '10 s',
      '20 s',
      '30 s',
    ])
    await expect(page.getByLabel('Site stays open for').locator('option')).toHaveText([
      '1 min',
      '5 min',
      '10 min',
      '20 min',
      '30 min',
    ])
  })

  test('adds a website as a clean hostname and keeps it after a reload', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await addSite(page, 'HTTPS://www.Blocked.test/some/path?x=1')

    await expect(page.getByText('blocked.test', { exact: true })).toBeVisible()
    await expect(page.getByText('0 today, 0 all-time')).toBeVisible()

    await page.reload()
    await openPauseWebsites(page)
    await expect(page.getByText('blocked.test', { exact: true })).toBeVisible()
  })

  test('shows the number of websites above the list and keeps it up to date', async ({
    openApp,
  }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await expect(page.getByText('0 websites')).toBeVisible()

    await addSite(page, 'blocked.test')
    await expect(page.getByText('1 website', { exact: true })).toBeVisible()

    await addSite(page, 'calm.test')
    await expect(page.getByText('2 websites')).toBeVisible()

    await page.reload()
    await openPauseWebsites(page)
    await expect(page.getByText('2 websites')).toBeVisible()

    await page.getByRole('button', { name: 'Remove blocked.test' }).click()
    await expect(page.getByText('1 website', { exact: true })).toBeVisible()
  })

  test('rejects invalid input, duplicates and covered subdomains', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await addSite(page, 'not a website')
    await expect(page.getByRole('alert')).toHaveText('Enter a valid website, e.g. youtube.com')

    await addSite(page, 'blocked.test')
    await addSite(page, 'www.blocked.test')
    await expect(page.getByRole('alert')).toHaveText('This website is already in the list.')

    await addSite(page, 'm.blocked.test')
    await expect(page.getByRole('alert')).toHaveText('Already covered by blocked.test.')
    await expect(page.getByText('m.blocked.test')).toHaveCount(0)
  })

  test('links a website to an addiction and removes it', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)
    await page.getByLabel('Feeds').selectOption({ label: 'Video Games' })
    await addSite(page, 'blocked.test')

    const addiction = page.getByRole('combobox', { name: 'Addiction for blocked.test' })
    await expect(addiction).toHaveValue('video-games')

    await addiction.selectOption({ label: 'No addiction' })
    await expect(addiction).toHaveValue('')

    await page.getByRole('button', { name: 'Remove blocked.test' }).click()
    await expect(page.getByText('blocked.test', { exact: true })).toBeHidden()
    await expect(page.getByText(/No websites yet/)).toBeVisible()
  })

  test('keeps the changed settings after a reload', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await page.getByLabel('Wait before continuing').selectOption('20')
    await page.getByLabel('Site stays open for').selectOption('1')
    await page.getByRole('switch', { name: 'Pause websites' }).click()

    await page.reload()
    await openPauseWebsites(page)

    await expect(page.getByLabel('Wait before continuing')).toHaveValue('20')
    await expect(page.getByLabel('Site stays open for')).toHaveValue('1')
    await expect(page.getByRole('switch', { name: 'Pause websites' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  test('cannot add the extension page itself as "current site"', async ({ openApp }) => {
    const page = await openApp()
    await openPauseWebsites(page)

    await page.getByRole('button', { name: 'Add current site' }).click()

    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByText(/No websites yet/)).toBeVisible()
  })
})

test.describe('Pause Websites friction page', () => {
  test.beforeEach(async ({ context }) => {
    await stubWebsites(context)
  })

  /** Put `blocked.test` on the list through the real page. */
  async function listBlockedSite(openApp: () => Promise<Page>) {
    const app = await openApp()
    await openPauseWebsites(app)
    await addSite(app, 'blocked.test')
    await expect(app.getByText('blocked.test', { exact: true })).toBeVisible()
    return app
  }

  test('does not touch websites that are not on the list', async ({ context, openApp }) => {
    await listBlockedSite(openApp)

    const tab = await openTab(context, 'https://calm.test/home')

    await expect(tab.locator('#site')).toHaveText('Reached calm.test/home')
  })

  test('pauses a listed website and opens it after the wait', async ({ context, openApp }) => {
    await listBlockedSite(openApp)

    const tab = await openTab(context, 'https://blocked.test/video?id=7')
    await expect(tab).toHaveURL(FRICTION_URL)

    const params = new URL(tab.url()).searchParams
    expect(params.get('host')).toBe('blocked.test')
    expect(params.get('url')).toBe('https://blocked.test/video?id=7')

    await expect(tab.getByRole('heading', { name: 'Hold on a moment' })).toBeVisible()
    await expect(tab.getByText('blocked.test', { exact: true })).toBeVisible()
    const proceed = tab.getByRole('button', { name: /Continue/ })
    await expect(proceed).toBeDisabled()
    await expect(proceed).toContainText('Continue in')

    // The real wait of 5 seconds.
    await expect(proceed).toBeEnabled({ timeout: 10_000 })
    await expect(proceed).toHaveText('Continue for 10 minutes')
    await proceed.click()

    await expect(tab.locator('#site')).toHaveText('Reached blocked.test/video')
    expect(tab.url()).toBe('https://blocked.test/video?id=7')

    // The bypass is active: a second navigation is not paused, subdomains included.
    await tab.goto('https://blocked.test/again')
    await expect(tab.locator('#site')).toHaveText('Reached blocked.test/again')
    await tab.goto('https://m.blocked.test/mobile')
    await expect(tab.locator('#site')).toHaveText('Reached m.blocked.test/mobile')
  })

  test('also pauses a subdomain of a listed website', async ({ context, openApp }) => {
    await listBlockedSite(openApp)

    const tab = await openTab(context, 'https://m.blocked.test/')
    await expect(tab).toHaveURL(FRICTION_URL)

    expect(new URL(tab.url()).searchParams.get('host')).toBe('blocked.test')
  })

  test('counts the pauses on the settings page', async ({ context, openApp }) => {
    const app = await listBlockedSite(openApp)

    const tab = await openTab(context, 'https://blocked.test/')
    await expect(tab).toHaveURL(FRICTION_URL)
    await expect(tab.getByText(/Paused 1 time today \(1 all-time\)/)).toBeVisible()

    await app.reload()
    await openPauseWebsites(app)
    await expect(app.getByText('1 today, 1 all-time')).toBeVisible()
  })

  test('shows the addiction the website feeds', async ({ context, openApp }) => {
    const app = await openApp()
    await openPauseWebsites(app)
    await app.getByLabel('Feeds').selectOption({ label: 'Social Media' })
    await addSite(app, 'blocked.test')
    await expect(app.getByText('blocked.test', { exact: true })).toBeVisible()

    const tab = await openTab(context, 'https://blocked.test/')
    await expect(tab).toHaveURL(FRICTION_URL)

    await expect(tab.getByText('Feeding: Social Media')).toBeVisible()
  })

  test('"Go back" returns to the previous page and counts the resisted urge', async ({
    context,
    openApp,
  }) => {
    const app = await listBlockedSite(openApp)
    const tab = await openTab(context, 'https://calm.test/start')
    await expect(tab.locator('#site')).toBeVisible()

    await tab.goto('https://blocked.test/').catch(() => {})
    await expect(tab).toHaveURL(FRICTION_URL)
    await tab.getByRole('button', { name: /Go back/ }).click()

    await expect(tab).toHaveURL('https://calm.test/start')
    await app.reload()
    await openPauseWebsites(app)
    await expect(app.getByText('You went back 1 time instead of continuing.')).toBeVisible()
  })

  test('"Go back" closes a tab that has no history', async ({ context, openApp }) => {
    await listBlockedSite(openApp)
    const opener = await openTab(context, 'https://calm.test/links')
    await expect(opener.locator('#site')).toBeVisible()

    // A link that opens in a new tab: its only history entry is the paused website.
    const [popup] = await Promise.all([
      context.waitForEvent('page'),
      opener.evaluate(() => void window.open('https://blocked.test/')),
    ])
    await expect(popup).toHaveURL(FRICTION_URL)
    const closed = popup.waitForEvent('close')

    await popup.getByRole('button', { name: /Go back/ }).click()

    await closed
    expect(opener.isClosed()).toBe(false)
  })

  test('does not pause anything while the switch is off', async ({ context, openApp }) => {
    const app = await listBlockedSite(openApp)
    await app.getByRole('switch', { name: 'Pause websites' }).click()
    await expect(app.getByRole('switch', { name: 'Pause websites' })).toHaveAttribute(
      'aria-checked',
      'false',
    )

    const tab = await openTab(context, 'https://blocked.test/free')

    await expect(tab.locator('#site')).toHaveText('Reached blocked.test/free')
  })

  test('stops pausing a website after it is removed', async ({ context, openApp }) => {
    const app = await listBlockedSite(openApp)
    await app.getByRole('button', { name: 'Remove blocked.test' }).click()
    await expect(app.getByText(/No websites yet/)).toBeVisible()

    const tab = await openTab(context, 'https://blocked.test/free')

    await expect(tab.locator('#site')).toHaveText('Reached blocked.test/free')
  })

  test('moves the ring in step with the countdown', async ({ context, extensionUrl }) => {
    // Real time: a transition does not follow the fake clock of Playwright.
    const tab = await context.newPage()
    await tab.goto(
      extensionUrl(`friction.html?host=blocked.test&url=${encodeURIComponent('https://blocked.test/')}`),
    )
    await expect(tab.getByText('00:05')).toBeVisible()

    // The countdown starts at the top. A ring that is mounted while the countdown runs
    // used to appear one second ahead, at 1 / 5 = 0.2, and to stay there for a second.
    expect(await ringFraction(tab)).toBeLessThan(0.08)

    await tab.waitForTimeout(500)

    // After half a second the line is at about 0.5 / 5 = 0.1. A line that waits for the
    // first tick would still be at 0, and one that starts ahead would be at 0.2.
    const early = await ringFraction(tab)
    expect(early).toBeGreaterThan(0.04)
    expect(early).toBeLessThan(0.17)

    // The moment "Continue" unlocks (and the sound plays), the circle is closed.
    await expect(tab.getByRole('button', { name: /Continue for/ })).toBeEnabled({ timeout: 10_000 })
    expect(await ringFraction(tab)).toBeGreaterThan(0.97)
  })

  test('shows an explanation when it is opened without a website', async ({
    context,
    extensionUrl,
  }) => {
    const tab = await context.newPage()

    await tab.goto(extensionUrl('friction.html'))

    await expect(tab.getByText(/needs a website from your pause list/)).toBeVisible()
    await expect(tab.getByRole('button', { name: /Continue/ })).toHaveCount(0)
  })

  test('rejects a `url` that does not belong to the `host`', async ({ context, extensionUrl }) => {
    const tab = await context.newPage()

    await tab.goto(
      extensionUrl(`friction.html?host=blocked.test&url=${encodeURIComponent('https://evil.test/')}`),
    )

    await expect(tab.getByText(/needs a website from your pause list/)).toBeVisible()
  })

  test('refuses to unlock a website that is not on the list', async ({
    context,
    extensionUrl,
  }) => {
    const tab = await context.newPage()
    await tab.clock.install()
    await tab.goto(
      extensionUrl(`friction.html?host=blocked.test&url=${encodeURIComponent('https://blocked.test/')}`),
    )
    await tab.clock.runFor(6000)

    await tab.getByRole('button', { name: /Continue/ }).click()

    await expect(tab.getByRole('alert')).toHaveText('Could not unlock this website. Please try again.')
  })
})
