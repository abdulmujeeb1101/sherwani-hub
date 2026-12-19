// Browser journeys (npm run e2e). Uses the project's own Chromium in .cache/ms-playwright
// (npm run e2e:install) and the dev site: an already running `npm run dev` is reused, otherwise
// one is started. The customer journey runs first; the admin journey continues its order.
import { defineConfig, devices } from '@playwright/test'

// The admin journey signs in with the demo owner password that the seed saved in .env (ruling R11).
try {
  process.loadEnvFile('.env')
} catch {
  // No .env: the admin journey says what's missing.
}

export default defineConfig({
  testDir: 'e2e',
  outputDir: '.cache/playwright-results',
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
  },
  projects: [
    { name: 'customer', testMatch: 'customer-journey.spec.ts' },
    { name: 'admin', testMatch: 'admin-journey.spec.ts', dependencies: ['customer'] },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/track',
    reuseExistingServer: true,
    timeout: 240_000,
  },
})
