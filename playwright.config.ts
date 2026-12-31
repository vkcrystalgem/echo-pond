import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const baseURL = 'http://localhost:4173'
const chromium = '/usr/bin/chromium'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL,
    reducedMotion: 'reduce',
    launchOptions: process.platform === 'linux' && existsSync(chromium)
      ? { executablePath: chromium }
      : {},
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: baseURL,
    timeout: 120_000,
  },
})
