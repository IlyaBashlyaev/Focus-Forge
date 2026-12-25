import { expect, test } from './fixtures.ts'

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
