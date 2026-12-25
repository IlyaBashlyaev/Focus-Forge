import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

async function openVideos(page: Page) {
  await page.getByRole('tab', { name: 'Tools' }).click()
  await page.getByRole('tab', { name: 'Useful Videos' }).click()
}

test.describe('Useful Videos', () => {
  test.beforeEach(async ({ context }) => {
    // The embedded player is replaced by a stub, so the test needs no network.
    await context.route('https://www.youtube.com/embed/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Player stub</h1>' }),
    )
  })

  test('lists the videos of `json/videos.json`', async ({ openApp }) => {
    const page = await openApp()

    await openVideos(page)

    await expect(page.getByRole('button', { name: /10 min\. Non-Sleep Deep Rest/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /20 min\. Non-Sleep Deep Rest/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /30 min\. Non-Sleep Deep Rest/ })).toBeVisible()
  })

  test('blocks YouTube until the user allows it', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)

    await page.getByRole('button', { name: /10 min\./ }).click()

    await expect(
      page.getByText('YouTube is blocked. Enable the toggle below to load videos.'),
    ).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
  })

  test('embeds the video after the consent is given', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()

    await page.getByRole('button', { name: /10 min\./ }).click()

    const frame = page.locator('iframe')
    await expect(frame).toHaveAttribute('src', 'https://www.youtube.com/embed/KHIbgSN2qAU')
    await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Player stub' })).toBeVisible()
  })

  test('keeps only one video open and closes it with a second click', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()

    await page.getByRole('button', { name: /10 min\./ }).click()
    await page.getByRole('button', { name: /20 min\./ }).click()

    await expect(page.locator('iframe')).toHaveCount(1)
    await expect(page.locator('iframe')).toHaveAttribute('src', /hEypv90GzDE/)

    await page.getByRole('button', { name: /20 min\./ }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
  })

  test('closes the open video when the consent is withdrawn', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()
    await page.getByRole('button', { name: /10 min\./ }).click()
    await expect(page.locator('iframe')).toHaveCount(1)

    await page.getByRole('switch').click()

    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  })

  test('remembers the consent after a reload', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()

    await page.reload()
    await openVideos(page)

    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  })
})
