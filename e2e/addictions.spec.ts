import { expect, test } from './fixtures.ts'

test.describe('Addictions', () => {
  test('lists the two default addictions', async ({ openApp }) => {
    const page = await openApp()

    await page.getByRole('tab', { name: 'Addictions' }).click()

    await expect(page.getByText('Social Media')).toBeVisible()
    await expect(page.getByText('Video Games')).toBeVisible()
  })

  test('shows the number of addictions above the list and keeps it up to date', async ({
    openApp,
  }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    await expect(page.getByText('2 addictions')).toBeVisible()

    await page.getByPlaceholder('e.g. Doomscrolling').fill('Doomscrolling')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText('3 addictions')).toBeVisible()

    await page.getByRole('button', { name: 'Remove Social Media' }).click()
    await page.getByRole('button', { name: 'Remove Video Games' }).click()
    await expect(page.getByText('1 addiction', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Remove Doomscrolling' }).click()
    await expect(page.getByText('0 addictions')).toBeVisible()

    // The number comes first, then the list.
    const countBox = await page.getByText('0 addictions').boundingBox()
    const hintBox = await page.getByText('No addictions tracked yet.').boundingBox()
    expect(countBox!.y).toBeLessThan(hintBox!.y)
  })

  test('adds an addiction with the button and with Enter', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    const field = page.getByPlaceholder('e.g. Doomscrolling')

    await field.fill('Doomscrolling')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('Doomscrolling')).toBeVisible()
    await expect(field).toHaveValue('')

    await field.fill('Snacking')
    await field.press('Enter')
    await expect(page.getByText('Snacking')).toBeVisible()
  })

  test('does not add an empty name or a duplicate', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    const field = page.getByPlaceholder('e.g. Doomscrolling')

    await expect(page.getByRole('button', { name: 'Add' })).toBeDisabled()
    await field.fill('   ')
    await expect(page.getByRole('button', { name: 'Add' })).toBeDisabled()

    await field.fill('social media')
    await page.getByRole('button', { name: 'Add' }).click()

    // `exact` makes the match case-sensitive, so a lower-case copy would be found.
    await expect(page.getByText('Social Media', { exact: true })).toHaveCount(1)
    await expect(page.getByText('social media', { exact: true })).toHaveCount(0)
  })

  test('removes an addiction and shows the empty state', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()

    await page.getByRole('button', { name: 'Remove Social Media' }).click()
    await expect(page.getByText('Social Media')).toBeHidden()

    await page.getByRole('button', { name: 'Remove Video Games' }).click()
    await expect(page.getByText('No addictions tracked yet.')).toBeVisible()
  })

  test('keeps the list after the popup is reopened', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    await page.getByPlaceholder('e.g. Doomscrolling').fill('Doomscrolling')
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByRole('button', { name: 'Remove Video Games' }).click()

    await page.reload()
    await page.getByRole('tab', { name: 'Addictions' }).click()

    await expect(page.getByText('Doomscrolling')).toBeVisible()
    await expect(page.getByText('Video Games')).toBeHidden()
  })

  test('offers the new addiction in the Focus Timer', async ({ openApp }) => {
    const page = await openApp()
    await page.getByRole('tab', { name: 'Addictions' }).click()
    await page.getByPlaceholder('e.g. Doomscrolling').fill('Doomscrolling')
    await page.getByRole('button', { name: 'Add' }).click()

    await page.getByRole('tab', { name: 'Focus Timer' }).click()
    await page.getByLabel('Addiction to be prevented').selectOption({ label: 'Doomscrolling' })

    await expect(page.getByText('resisting Doomscrolling')).toBeVisible()
  })
})
