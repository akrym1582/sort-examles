import { expect, test } from '@playwright/test'

test('初期の1万要素を低速から一巡後の高速再生まで通しで見る', async ({ page }) => {
  test.setTimeout(75000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('./')
  await expect(page.getByLabel('要素数')).toHaveValue('10000')
  await expect(page.getByLabel('再生速度')).toHaveValue('0')
  await expect(page.locator('.stage')).toHaveAttribute('data-size', '10000')
  await expect(page.locator('.stage')).toHaveAttribute('data-displayed', '24')
  await expect(page.locator('.mini-map')).toHaveAttribute('data-points', '10000')
  await expect(page.locator('.stats dd').last()).toHaveText(/[0-9.]+ms/, { timeout: 10000 })
  const slider = page.getByRole('slider')
  const start = Date.now()
  await page.getByRole('button', { name: '再生', exact: true }).click()
  await expect(page.locator('.speed strong')).toHaveText('低速')
  await expect(slider).not.toHaveValue('0')
  expect(Date.now() - start).toBeGreaterThanOrEqual(480)
  await expect(page.locator('.speed strong')).toHaveText('加速中', { timeout: 12000 })
  await expect(page.locator('.full-map')).toHaveAttribute('data-points', '10000', {
    timeout: 30000,
  })
  await expect(page.locator('.speed strong')).toHaveText('高速')
  await expect(page.locator('.caption h2')).toHaveText('整列完了', { timeout: 18000 })
  expect(await slider.inputValue()).toEqual(await slider.getAttribute('max'))
  const shown = await page.locator('.stage').getAttribute('aria-label')
  const numbers = shown?.split('　').at(-1)?.split('、').map(Number)
  expect(numbers).toEqual(numbers?.toSorted((a, b) => a - b))
  expect(errors).toEqual([])
})

test('1万件の6画面比較で操作数が同期し、小さな画面でも手数と実測値を読める', async ({ page }) => {
  test.setTimeout(70000)
  await page.goto('./?sort=quick,bubble,merge,heap,insertion,selection&size=10000')
  const slider = page.getByRole('slider')
  await expect(page.locator('article')).toHaveCount(6)
  await expect(slider).toBeEnabled({ timeout: 40000 })
  await slider.fill('210')
  const counters = await page.locator('article .count strong').allTextContents()
  expect(new Set(counters.map((s) => s.split(' / ')[0])).size).toBe(1)
  const last = Number(await slider.getAttribute('max'))
  await slider.fill(String(last - 88))
  await expect(page.locator('article .full-map')).toHaveCount(6)
  await expect(page.locator('article.finished')).toHaveCount(3)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    const clipped = await page
      .locator('article .lane-head,article .stats dd,article .count,article .stats')
      .evaluateAll((elements) =>
        elements
          .filter((element) => element.scrollWidth > element.clientWidth + 1)
          .map((element) => element.textContent),
      )
    expect(clipped, '幅 ' + width + 'px').toEqual([])
  }
  await page.getByRole('button', { name: '最後の手へ' }).click()
  await expect(page.locator('article.finished')).toHaveCount(6)
})

test('降順1万件の結果を全方式について集計し、動画のコマ数と区別する', async ({ page }) => {
  test.setTimeout(150000)
  await page.goto('./?size=10000&order=reversed')
  await page.getByRole('button', { name: '計測結果' }).click()
  await expect(page.getByRole('button', { name: '再計測' })).toBeEnabled({ timeout: 130000 })
  const bubble = page.getByRole('row').filter({ hasText: 'バブルソート' })
  const values = await bubble.locator('td').allTextContents()
  expect(values.slice(0, 6)).toEqual([
    '99,990,000',
    '49,995,000',
    '49,995,000',
    '99,990,000',
    '0',
    '8',
  ])
  const times = await page.locator('tbody tr td:last-child').allTextContents()
  expect(times.every((text) => Number(text) > 0)).toBe(true)
  await expect(page.locator('.worker-warning')).toHaveCount(0)
})
