import { defineConfig } from '@playwright/test'

// CDP simula toques y notificaciones: solo existe en Chrome. La publicación usa una cuenta fija,
// así que aquí la prueba un navegador; en GitHub cada uno tiene su servidor y la prueban los tres.
const soloChrome = process.env.CI ? /gestos|instalar y avisos/ : /gestos|instalar y avisos|el administrador publica/

const servidor = (puerto, antes = '') => ({ command: `${antes}npx vite preview --port ${puerto} --strictPort`, url: `http://localhost:${puerto}`, env: { HOY: '2027-02-16T18:00:00Z' }, timeout: 60000, reuseExistingServer: false })

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 25000,
  workers: process.env.CI ? 2 : 4,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:5199', locale: 'es-MX', timezoneId: 'America/Hermosillo', actionTimeout: 6000,
  },
  projects: [
    { name: 'chrome', use: { channel: 'chrome' } }, // el Chromium reducido de Playwright se cierra al recibir una notificación
    { name: 'firefox', use: { browserName: 'firefox' }, grepInvert: soloChrome },
    { name: 'safari', use: { browserName: 'webkit' }, grepInvert: soloChrome },
  ],
  webServer: [servidor(5199, 'npm run build && '), servidor(5198)], // arrancan en orden: el segundo usa la compilación del primero
})
