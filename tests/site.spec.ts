import { test, expect, type Page } from '@playwright/test'
import { algorithms } from '../src/engine/catalog'

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

async function launch(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })
  const response = await page.goto('./?size=24&seed=802675')
  expect(response?.ok()).toBe(true)
  await expect(page.getByRole('heading', { name: /クイックソート/ })).toBeVisible()
  await expect(page.locator('.stats dd').last()).toHaveText(/[0-9]+\.[0-9]+μs/)
  expect(errors).toEqual([])
  return errors
}

async function arrays(page: Page) {
  return page
    .getByRole('img', { name: /の配列/ })
    .evaluateAll((elements) =>
      elements.map((element) =>
        element.getAttribute('aria-label')?.split('　')[1].split('、').map(Number),
      ),
    )
}

test('サブパスで再生・停止・ステップ移動・先頭への復帰', async ({ page }) => {
  const errors = await launch(page)
  const before = await arrays(page)
  const slider = page.getByRole('slider')
  await expect(slider).toHaveValue('0')
  await button(page, '1手進む').click()
  await expect(slider).toHaveValue('1')
  expect(await arrays(page)).not.toEqual(before)
  await button(page, '1手戻る').click()
  expect(await arrays(page)).toEqual(before)
  await page.getByLabel('再生速度').selectOption('4')
  await button(page, '再生').click()
  await expect(slider).not.toHaveValue('0')
  await button(page, '一時停止').click()
  const stopped = await slider.inputValue()
  await expect(button(page, '再生')).toBeVisible()
  await slider.fill('50')
  await expect(slider).toHaveValue('50')
  expect(Number(stopped)).toBeGreaterThan(0)
  await button(page, '最初に戻る').click()
  expect(await arrays(page)).toEqual(before)
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveValue('1')
  await page.keyboard.press('End')
  await expect(page.getByText('整列完了')).toBeVisible()
  expect((await arrays(page))[0]).toEqual(before[0]?.toSorted((a, b) => a - b))
  await button(page, 'もう一度再生').click()
  await expect(button(page, '一時停止')).toBeVisible()
  await page.keyboard.press('Home')
  await expect(slider).toHaveValue('0')
  expect(errors).toEqual([])
})

test('全方式を選択でき、解説から該当する手にジャンプできる', async ({ page }) => {
  const errors = await launch(page)
  await button(page, '詳しい解説').click()
  await button(page, '大小で分割の最初へ移動').click()
  await expect(page.locator('.caption h2')).toHaveText('大小で分割')
  await page.getByLabel('要素数').selectOption('8')
  await page.getByLabel('初期配列').selectOption('reversed')
  await expect(button(page, '配列を作り直す')).toBeDisabled()
  for (let index = 0; index < algorithms.length; index++) {
    await page.locator('.algorithm-name').click()
    const option = page.locator('.algorithm-list button').nth(index)
    const name = await option.locator('span').evaluate((el) => el.firstChild?.textContent)
    await option.click()
    await expect(page.locator('h1')).toHaveText(name!)
    expect((await arrays(page))[0]).toEqual([8, 7, 6, 5, 4, 3, 2, 1])
    await button(page, '最後の手へ').click()
    expect((await arrays(page))[0]).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  }
  await button(page, '次のアルゴリズム').click()
  await expect(page.locator('h1')).toHaveText('クイックソート')
  await button(page, '前のアルゴリズム').click()
  await expect(page.locator('h1')).toHaveText(algorithms.at(-1)!.name)
  expect(errors).toEqual([])
})

test('同一入力で2〜6種を並べ、早く終わった方式は完了状態を保つ', async ({ page }) => {
  const errors = await launch(page)
  const original = await arrays(page)
  await button(page, '比較モード').click()
  await expect(page.getByRole('article')).toHaveCount(4)
  expect(await arrays(page)).toEqual(Array.from({ length: 4 }, () => original[0]))
  await button(page, '比較するソートを選択').click()
  const choices = page.locator('.algorithm-list button')
  for (const i of [1, 2, 3]) await choices.nth(i).click()
  await expect(button(page, 'この組み合わせで比較')).toBeDisabled()
  for (const i of [1, 2, 3, 4, 5]) await choices.nth(i).click()
  await expect(choices.nth(6)).toBeDisabled()
  await button(page, 'この組み合わせで比較').click()
  await expect(page.getByRole('article')).toHaveCount(6)
  await page.getByRole('slider').fill('160')
  await expect(page.locator('article.finished')).toHaveCount(1)
  await button(page, '最後の手へ').click()
  await expect(page.locator('article.finished')).toHaveCount(6)
  await button(page, '配列を作り直す').click()
  await expect(page.getByRole('slider')).toHaveValue('0')
  const shuffled = await arrays(page)
  expect(shuffled[0]).not.toEqual(original[0])
  expect(shuffled.every((a) => String(a) === String(shuffled[0]))).toBe(true)
  await page.getByRole('slider').fill('4')
  await button(page, 'マージソート').click()
  await expect(page.locator('h1')).toHaveText('マージソート')
  await expect(page.getByRole('slider')).toHaveValue('4')
  expect(errors).toEqual([])
})

test('全方式の実測、並べ替え、再計測と結果からの選択', async ({ page }) => {
  const errors = await launch(page)
  await button(page, '計測結果').click()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(algorithms.length)
  await expect(button(page, '再計測')).toBeEnabled()
  await page.getByRole('button', { name: '補助 (B)' }).click()
  const bytes = await page.locator('tbody .sorted').allTextContents()
  expect(bytes.map(Number)).toEqual(bytes.map(Number).toSorted((a, b) => a - b))
  await button(page, '再計測').click()
  await expect(button(page, '再計測')).toBeEnabled()
  await page.getByText('数え方・計測条件').click()
  await expect(page.getByText(/最大同時使用量/)).toBeVisible()
  await button(page, 'ヒープソート').click()
  await expect(page.locator('h1')).toHaveText('ヒープソート')
  expect(errors).toEqual([])
})

test('WebGL 無効時も描画し、補助機能と全画面表示を切り替えられる', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  const errors = await launch(page)
  const pixels = await page
    .locator('.stage canvas')
    .nth(1)
    .evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')!
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let opaque = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] === 255) opaque++
      return opaque
    })
  expect(pixels).toBeGreaterThan(10000)
  await button(page, '表示設定').click()
  const settings = page.getByRole('switch')
  await expect(settings.nth(2)).toHaveAttribute('aria-checked', 'false')
  for (const toggle of await settings.all()) {
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
  }
  await page.keyboard.press('Escape')
  await button(page, '操作音').click()
  await expect(button(page, '操作音')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('m')
  await expect(button(page, '操作音')).toHaveAttribute('aria-pressed', 'false')
  await button(page, '全画面表示').click()
  await expect(button(page, '全画面を終了')).toBeVisible()
  await button(page, '全画面を終了').click()
  await expect(button(page, '使い方')).toBeVisible()
  expect(errors).toEqual([])
})

test('スマートフォンでも操作が収まり、凡例と棒は重ならない', async ({ page }) => {
  const errors = await launch(page)
  for (const [width, height] of [
    [320, 640],
    [375, 667],
    [390, 844],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.body.scrollHeight)).toBeLessThanOrEqual(height)
    if (await page.locator('.legend').isVisible()) {
      const dots = await page
        .locator('.legend li')
        .evaluateAll((items) => items.map((li) => li.getBoundingClientRect()))
      expect(dots[0].right).toBeLessThan(dots[1].left)
      expect(dots[1].right).toBeLessThan(dots[2].left)
    }
    if (width < 560) {
      const arrow = await page.locator('.scene-arrow.right').boundingBox()
      const stage = await page.locator('.stage').boundingBox()
      expect(arrow!.y + arrow!.height).toBeLessThan(stage!.y)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, '比較モード').click()
  await expect(page.locator('article')).toHaveCount(4)
  await page.getByLabel('要素数').selectOption('96')
  await page.getByLabel('初期配列').selectOption('few')
  await button(page, '最後の手へ').click()
  const result = await arrays(page)
  expect(new Set(result[0]).size).toBe(5)
  expect(result.every((v) => String(v) === String(result[0]))).toBe(true)
  await button(page, '比較するソートを選択').click()
  for (const i of [4, 5]) await page.locator('.algorithm-list button').nth(i).click()
  await button(page, 'この組み合わせで比較').click()
  await button(page, '最後の手へ').click()
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [667, 375],
    [844, 390],
    [1152, 864],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    const clipped = await page
      .locator('article .stats')
      .evaluateAll((groups) =>
        groups.flatMap((group) =>
          [...group.querySelectorAll('dd')]
            .filter(
              (dd) =>
                dd.scrollWidth > dd.clientWidth + 1 ||
                dd.getBoundingClientRect().right > group.getBoundingClientRect().right + 1,
            )
            .map((dd) => dd.textContent),
        ),
      )
    expect(clipped, `幅 ${width}px`).toEqual([])
  }
  expect(errors).toEqual([])
})

test('共有リンクが複数レーンの並び、途中の配列、再生速度を再現する', async ({ page, context }) => {
  const errors = await launch(page)
  await button(page, '比較モード').click()
  await page.getByLabel('要素数').selectOption('16')
  await page.getByLabel('初期配列').selectOption('few')
  await button(page, '配列を作り直す').click()
  await page.getByLabel('再生速度').selectOption('2')
  await page.getByRole('slider').fill('42')
  const before = await arrays(page)
  await button(page, 'この場面を共有').click()
  const url = await page.getByLabel('共有リンク').inputValue()
  expect(url).toContain('/sort-examles/?sort=quick,bubble,merge,heap')
  await button(page, 'リンクをコピー').click()
  await expect(page.getByText(/コピーしました|上の欄のリンク/)).toBeVisible()
  const other = await context.newPage()
  await other.goto(url)
  await expect(other.getByRole('slider')).toHaveValue('42')
  await expect(other.getByRole('article')).toHaveCount(4)
  await expect(other.getByLabel('再生速度')).toHaveValue('2')
  expect(await arrays(other)).toEqual(before)
  await expect(button(other, '再生')).toBeVisible()
  await other.close()
  expect(errors).toEqual([])
})

test('通常のアニメーションで再生中の解説と停止中の1手を区別できる', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors = await launch(page)
  await page.getByRole('slider').fill('2')
  await expect(page.locator('.operation-cue strong')).toHaveText('12 < 19')
  await expect(page.locator('.caption p')).toHaveText(/ピボットの 19/)
  await button(page, '再生').click()
  await expect(page.locator('.caption p')).toHaveText(/左に集めます/)
  await expect(page.getByRole('slider')).not.toHaveValue('2')
  await button(page, '一時停止').click()
  await expect(page.locator('.caption p')).not.toHaveText(/左に集めます/)
  await button(page, '比較モード').click()
  await page.getByLabel('要素数').selectOption('8')
  await page.getByLabel('初期配列').selectOption('reversed')
  await page.getByLabel('再生速度').selectOption('16')
  await button(page, '再生').click()
  await expect(page.locator('article.finished')).toHaveCount(4)
  await expect(button(page, 'もう一度再生')).toBeVisible()
  expect(errors).toEqual([])
})
