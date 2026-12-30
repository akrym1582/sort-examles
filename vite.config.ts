import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  // 相対パスにして GitHub Pages のプロジェクト配下でも Worker・フォントを解決する。
  base: './',
  plugins: [react(), tailwindcss()],
  test: { include: ['src/**/*.test.ts'] },
  lint: {
    ignorePatterns: ['dist/**', 'playwright-report/**', 'test-results/**'],
    plugins: ['typescript', 'react', 'unicorn', 'oxc'],
    categories: { correctness: 'error' },
    options: { typeAware: true },
  },
  fmt: {
    semi: false,
    singleQuote: true,
    printWidth: 100,
    ignorePatterns: ['dist/**', 'playwright-report/**', 'test-results/**', 'package-lock.json'],
  },
})
