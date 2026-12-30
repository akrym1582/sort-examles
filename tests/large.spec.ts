import { expect, test } from '@playwright/test'
import { algorithms } from '../src/engine/catalog'

test('初期の1万要素を冒頭から速いペースで一巡後の高速再生まで通しで見る', async ({ page }) => {
  test.setTimeout(75000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('./')
  await expect(page.getByLabel('要素数')).toHaveValue('10000')
  await expect(page.getByLabel('再生速度')).toHaveValue('0')
  await expect(page.locator('.stage,.scale-preview,.mini-map')).toHaveCount(0)
  await expect(page.locator('.full-map')).toHaveAttribute('data-points', '10000')
  await expect(page.locator('.stats dd').last()).toHaveText(/[0-9.]+ms/, { timeout: 10000 })
  const slider = page.getByRole('slider')
  await page.getByRole('button', { name: '再生', exact: true }).click()
  await expect(page.locator('.speed strong')).toHaveText('加速中', { timeout: 1500 })
  await expect
    .poll(async () => Number(await slider.inputValue()), { timeout: 1800 })
    .toBeGreaterThan(50)
  await expect(page.locator('.full-map')).toHaveAttribute('data-points', '10000')
  await expect(page.locator('.operation-cue')).toContainText('一巡目')
  await expect(page.locator('.operation-cue')).toContainText('/ 17,969 手')
  await expect(page.locator('.speed strong')).toHaveText('高速', { timeout: 20000 })
  await expect(page.locator('.caption h2')).toHaveText('整列完了', { timeout: 18000 })
  expect(await slider.inputValue()).toEqual(await slider.getAttribute('max'))
  await expect(page.locator('.full-map')).toHaveAttribute('data-points', '10000')
  await expect(page.locator('.stage')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('1万件の6画面比較で操作数が同期し、小さな画面でも手数と実測値を読める', async ({ page }) => {
  test.setTimeout(70000)
  await page.goto('./?sort=quick,bubble,merge,heap,insertion,selection&size=10000')
  const slider = page.getByRole('slider')
  await expect(page.locator('article')).toHaveCount(6)
  await expect(slider).toBeEnabled({ timeout: 40000 })
  await slider.fill('9')
  await expect(page.locator('article .full-map[data-points="10000"]')).toHaveCount(6)
  await slider.fill('10')
  await expect(page.locator('article .full-map')).toHaveCount(6)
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
    [1281, 720],
    [1366, 768],
    [1440, 900],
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
  await expect(page.locator('article .full-map')).toHaveCount(6)
})

test('長い英語名と大きな計測値が並んでも全体図を操作できる', async ({ page }) => {
  await page.goto('./?sort=binary-insertion&size=10000')
  await page.getByRole('button', { name: '最後の手へ' }).click()
  await expect(page.locator('.stats dd').last()).toHaveText(/[0-9.]+ms/)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [562, 490],
    [667, 375],
    [761, 950],
    [768, 1024],
    [941, 720],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.full-map')).toBeInViewport()
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByLabel('要素数').selectOption('24')
  await expect(page.locator('.stage')).toHaveAttribute('data-displayed', '24')
  await page.getByLabel('要素数').selectOption('10000')
  await expect(page.locator('.full-map')).toHaveAttribute('data-points', '10000')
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
  expect(times).toHaveLength(algorithms.length)
  expect(times.every((text) => Number(text) > 0)).toBe(true)
  await expect(page.locator('.worker-warning')).toHaveCount(0)
})

test('全体図から任意の位置を調べ、1万件の途中を共有リンクで復元する', async ({ page }) => {
  await page.goto('./?sort=quick&size=10000&seed=10422')
  const slider = page.getByRole('slider')
  await expect(slider).toBeEnabled({ timeout: 15000 })
  await page.locator('.full-map').hover({ position: { x: 90, y: 60 } })
  await expect(page.locator('.map-guide span')).toHaveText(/番目.+値/)
  await page.getByRole('button', { name: '詳しい解説' }).click()
  await page.getByRole('button', { name: '位置を確定の最初へ移動' }).click()
  await expect(page.locator('.caption h2')).toHaveText('位置を確定')
  const first = await slider.inputValue()
  const operation = await slider.getAttribute('aria-valuetext')
  expect(operation).toBe('17,969 手目')
  expect(Number(first)).toBeLessThan(17969)
  await expect(page.locator('.full-map')).toBeVisible()
  const before = await page
    .locator('.full-map')
    .evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  await page.getByRole('button', { name: 'この場面を共有' }).click()
  const link = await page.getByLabel('共有リンク').inputValue()
  expect(link).toContain('step=17969')
  await page.goto(link)
  await expect(slider).toHaveValue(first)
  await expect(page.locator('.full-map')).toBeVisible()
  expect(
    (await page.locator('.full-map').evaluate((el) => (el as HTMLCanvasElement).toDataURL())) ===
      before,
  ).toBe(true)
  await slider.focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: '一時停止' })).toBeVisible()
})

test('Worker を読み込めなかったときに再試行できる', async ({ page }) => {
  // 最初の1回だけ Worker の生成に失敗する端末を再現する。
  await page.addInitScript(() => {
    const Native = window.Worker
    window.Worker = new Proxy(Native, {
      construct() {
        window.Worker = Native
        throw new Error('worker unavailable')
      },
    })
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'もう一度試す' }).click()
  await expect(page.getByRole('slider')).toBeEnabled({ timeout: 15000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})
