import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 25000,
  workers: process.env.CI ? 2 : 4,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:5199', locale: 'es-MX', timezoneId: 'America/Hermosillo', actionTimeout: 6000,
    channel: 'chrome', // el Chromium reducido de Playwright se cierra al recibir una notificación
  },
  webServer: { command: 'npm run build && npx vite preview --port 5199 --strictPort', url: 'http://localhost:5199', env: { HOY: '2027-02-16T18:00:00Z' }, timeout: 60000, reuseExistingServer: false },
})
