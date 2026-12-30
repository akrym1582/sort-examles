import { defineConfig } from '@playwright/test'

// 実際の公開先と同じサブパスで、ビルド後の相対参照と Worker の読み込みも検証する。
const baseURL = 'http://127.0.0.1:4188/sort-examles/'
export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    // CI の終了済みプロセスが残っていても、空きポートで独立したプレビューを起動する。
    command:
      'npm run preview -- --host 127.0.0.1 --port 4188 --strictPort --base /sort-examles/ --bypass-lock',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 3000 },
    url: baseURL,
    reuseExistingServer: false,
  },
})
