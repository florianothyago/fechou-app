import { defineConfig, devices } from '@playwright/test'

// UI-FUND-04 §A.3: prova por pixel local (darwin) do kit v3 contra `next dev`.
// Fora do CI até existir baseline Linux. Rodar: npm run test:visual
const PORTA = Number(process.env.VISUAL_PORT ?? 3005)

export default defineConfig({
  testDir: './tests/visual',
  testMatch: /.*\.visual\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['line']],
  outputDir: 'test-results/visual',
  snapshotPathTemplate: '{testDir}/__snapshots__/{arg}-{platform}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: 'disabled', caret: 'hide' } },
  use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${PORTA}`, reducedMotion: 'reduce', colorScheme: 'light', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: {
    command: `npx next dev -p ${PORTA} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORTA}/dev/kit`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
