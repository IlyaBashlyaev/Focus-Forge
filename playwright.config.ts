import { defineConfig } from '@playwright/test'

// The tests load the built extension from `dist/` into Chromium, so run `npm run build`
// first. `npm run test:e2e` does both.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
})
