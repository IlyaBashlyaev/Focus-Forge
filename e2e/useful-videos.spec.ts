import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

async function openVideos(page: Page) {
  await page.getByRole('tab', { name: 'Tools' }).click()
  await page.getByRole('tab', { name: 'Useful Videos' }).click()
}

test.describe('Useful Videos', () => {
  test.beforeEach(async ({ context }) => {
    // The embedded player is replaced by a stub, so the test needs no network.
    await context.route('https://open.spotify.com/embed/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Player stub</h1>' }),
    )
  })

  test('does not contact Spotify before the user allows it', async ({ context, openApp }) => {
    const requests: string[] = []
    context.on('request', (request) => {
      if (request.url().includes('spotify')) requests.push(request.url())
    })
    const page = await openApp()
    await openVideos(page)

    await page.getByRole('button', { name: /10 min\./ }).click()
    await expect(page.getByText(/Spotify is blocked/)).toBeVisible()

    expect(requests).toEqual([])
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  })

  test('lists the videos of `json/videos.json`', async ({ openApp }) => {
    const page = await openApp()

    await openVideos(page)

    await expect(page.getByRole('button', { name: /10 min\. Non-Sleep Deep Rest/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /20 min\. Non-Sleep Deep Rest/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /30 min\. Non-Sleep Deep Rest/ })).toBeVisible()
  })

  test('blocks Spotify until the user allows it', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)

    await page.getByRole('button', { name: /10 min\./ }).click()

    await expect(
      page.getByText('Spotify is blocked. Enable the toggle below to load the content.'),
    ).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
  })

  test('embeds the video after the consent is given', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()

    await page.getByRole('button', { name: /10 min\./ }).click()

    const frame = page.locator('iframe')
    await expect(frame).toHaveAttribute(
      'src',
      'https://open.spotify.com/embed/track/1ZUjVHrZWEg5a9j89QL5aE',
    )
    await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Player stub' })).toBeVisible()
  })

  test('keeps only one video open and closes it with a second click', async ({ openApp }) => {
    const page = await openApp()
    await openVideos(page)
    await page.getByRole('switch').click()

    await page.getByRole('button', { name: /10 min\./ }).click()
    await page.getByRole('button', { name: /20 min\./ }).click()

    await expect(page.locator('iframe')).toHaveCount(1)
    await expect(page.locator('iframe')).toHaveAttribute('src', /4jomG2TtGLGcbUxwjpS6q4/)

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
