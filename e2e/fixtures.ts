import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const EXTENSION_PATH = path.resolve(import.meta.dirname, '../dist')

interface Fixtures {
  /** A fresh Chromium profile with the built extension loaded. */
  context: BrowserContext
  extensionId: string
  /** `chrome-extension://<id>/<path>` */
  extensionUrl: (relativePath: string) => string
  /** The popup content (`index.html`) in a tab with the popup size of 450x600. */
  openApp: () => Promise<Page>
}

export const test = base.extend<Fixtures>({
  context: async ({}, use) => {
    if (!fs.existsSync(path.join(EXTENSION_PATH, 'manifest.json'))) {
      throw new Error('`dist/` is missing. Run `npm run build` first, or use `npm run test:e2e`.')
    }

    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-forge-e2e-'))
    const context = await chromium.launchPersistentContext(userDataDir, {
      // The "chromium" channel is the new headless mode, which supports extensions.
      channel: 'chromium',
      headless: true,
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    })

    await use(context)

    await context.close()
    fs.rmSync(userDataDir, { recursive: true, force: true })
  },

  extensionId: async ({ context }, use) => {
    let [worker] = context.serviceWorkers()
    worker ??= await context.waitForEvent('serviceworker')
    await use(new URL(worker.url()).host)
  },

  extensionUrl: async ({ extensionId }, use) => {
    await use((relativePath) => `chrome-extension://${extensionId}/${relativePath}`)
  },

  openApp: async ({ context, extensionUrl }, use) => {
    await use(async () => {
      const page = await context.newPage()
      await page.setViewportSize({ width: 450, height: 600 })
      await page.goto(extensionUrl('index.html'))
      return page
    })
  },
})

/**
 * Answer every request to `*.blocked.test` and `*.calm.test` with a small page, so the
 * tests need no network. `blocked.test` is the website that the tests put on the list.
 *
 * The answer comes after `RESPONSE_DELAY_MS`, like a response over a real network. An
 * instant answer sometimes lets the page commit before the service worker has
 * redirected the tab (about every second run). The paused website then stays in the
 * history, and "Go back" returns to it and is redirected to the pause again.
 */
const RESPONSE_DELAY_MS = 300

export async function stubWebsites(context: BrowserContext) {
  await context.route(/^https:\/\/([\w-]+\.)*(blocked|calm)\.test\//, async (route) => {
    const { host, pathname } = new URL(route.request().url())
    await new Promise((resolve) => setTimeout(resolve, RESPONSE_DELAY_MS))
    return route.fulfill({
      contentType: 'text/html',
      body: `<title>${host}</title><h1 id="site">Reached ${host}${pathname}</h1>`,
    })
  })
}

/**
 * How much of the circle the line covers right now, from 0 to 1. It reads the animated
 * value, so a line that is still on its way shows a value between the two ends.
 */
export function ringFraction(page: Page) {
  return page.evaluate(() => {
    const [, bar] = Array.from(document.querySelectorAll('circle'))
    const circumference = 2 * Math.PI * Number(bar.getAttribute('r'))
    return 1 - parseFloat(getComputedStyle(bar).strokeDashoffset) / circumference
  })
}

export { expect }
