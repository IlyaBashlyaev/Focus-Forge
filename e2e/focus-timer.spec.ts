import { expect, ringFraction, test } from './fixtures.ts'

test.describe('Focus Timer ring', () => {
  // These tests run in real time: a transition does not follow the fake clock of Playwright.

  test('starts moving at once and closes the circle when the time is up', async ({ openApp }) => {
    const page = await openApp()
    await page.getByLabel('Focus time (min)').fill('0')
    await page.getByLabel('Focus time (sec)').fill('4')
    expect(await ringFraction(page)).toBeCloseTo(0, 2)

    await page.getByRole('button', { name: 'Start' }).click()
    await page.waitForTimeout(500)

    // After half a second a quarter of the first second is gone, so the line is at
    // about 0.5 / 4 = 0.125. A line that waits for the first tick would still be at 0.
    const early = await ringFraction(page)
    expect(early).toBeGreaterThan(0.05)
    expect(early).toBeLessThan(0.3)

    // The moment the digits show 00:00 (and the sound plays), the circle is closed.
    await expect(page.getByText('Loop broken. Well done.')).toBeVisible()
    expect(await ringFraction(page)).toBeGreaterThan(0.97)
  })

  test('keeps the line in step with the digits', async ({ openApp }) => {
    const page = await openApp()
    await page.getByLabel('Focus time (min)').fill('0')
    await page.getByLabel('Focus time (sec)').fill('10')
    await page.getByRole('button', { name: 'Start' }).click()

    await expect(page.getByText('00:07')).toBeVisible()

    // 3 s have passed, so the line is at 0.3 and moving toward 0.4.
    const fraction = await ringFraction(page)
    expect(fraction).toBeGreaterThan(0.28)
    expect(fraction).toBeLessThan(0.45)
  })
})

test.describe('Focus Timer', () => {
  test('shows one minute and the first addiction on start', async ({ openApp }) => {
    const page = await openApp()

    await expect(page.getByRole('heading', { name: 'Focus Forge' })).toBeVisible()
    await expect(page.getByText('01:00')).toBeVisible()
    await expect(page.getByText('resisting Social Media')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Focus Timer' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('sets the time with the two inputs', async ({ openApp }) => {
    const page = await openApp()

    await page.getByLabel('Focus time (min)').fill('25')
    await page.getByLabel('Focus time (sec)').fill('30')

    await expect(page.getByText('25:30')).toBeVisible()
  })

  test('clamps an out-of-range time', async ({ openApp }) => {
    const page = await openApp()

    await page.getByLabel('Focus time (min)').fill('150')
    await page.getByLabel('Focus time (sec)').fill('99')

    await expect(page.getByText('99:59')).toBeVisible()
  })

  test('counts down, pauses, resumes and resets', async ({ openApp }) => {
    const page = await openApp()
    await page.clock.install()
    await page.reload()
    await page.getByLabel('Focus time (min)').fill('0')
    await page.getByLabel('Focus time (sec)').fill('30')

    await page.getByRole('button', { name: 'Start' }).click()
    await page.clock.runFor(5000)
    await expect(page.getByText('00:25')).toBeVisible()

    await page.getByRole('button', { name: 'Pause' }).click()
    await page.clock.runFor(10_000)
    await expect(page.getByText('00:25')).toBeVisible()

    await page.getByRole('button', { name: 'Start' }).click()
    await page.clock.runFor(5000)
    await expect(page.getByText('00:20')).toBeVisible()

    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.getByText('00:30')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
  })

  test('locks the inputs while the timer runs', async ({ openApp }) => {
    const page = await openApp()
    await page.clock.install()
    await page.reload()

    await page.getByRole('button', { name: 'Start' }).click()

    await expect(page.getByLabel('Focus time (min)')).toBeDisabled()
    await expect(page.getByLabel('Focus time (sec)')).toBeDisabled()
    await expect(page.getByLabel('Addiction to be prevented')).toBeDisabled()
  })

  test('congratulates when the time is up', async ({ openApp }) => {
    const page = await openApp()
    await page.clock.install()
    await page.reload()
    await page.getByLabel('Focus time (min)').fill('0')
    await page.getByLabel('Focus time (sec)').fill('3')

    await page.getByRole('button', { name: 'Start' }).click()
    await page.clock.runFor(3000)

    await expect(page.getByText('00:00')).toBeVisible()
    await expect(page.getByText('Loop broken. Well done.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()

    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.getByText('Loop broken. Well done.')).toBeHidden()
    await expect(page.getByText('00:03')).toBeVisible()
  })

  test('shows the addiction that was chosen', async ({ openApp }) => {
    const page = await openApp()

    await page.getByLabel('Addiction to be prevented').selectOption({ label: 'Video Games' })

    await expect(page.getByText('resisting Video Games')).toBeVisible()
  })

  test('cannot start with 00:00', async ({ openApp }) => {
    const page = await openApp()

    await page.getByLabel('Focus time (min)').fill('0')
    await page.getByLabel('Focus time (sec)').fill('0')

    await expect(page.getByRole('button', { name: 'Start' })).toBeDisabled()
  })
})
