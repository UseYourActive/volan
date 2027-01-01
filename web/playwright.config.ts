import { defineConfig, devices } from '@playwright/test';

// Without BASE_URL the image runs here with a played sign-in and played cars. With it, the tests marked @project or
// @people run through a real gateway, one mark at a time because of its limit of requests:
// BASE_URL=http://127.0.0.1:8000 npx playwright test --grep @project
const outside = process.env['BASE_URL'];

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/browser',
  timeout: 30_000,
  fullyParallel: true,
  // The machine of the checks has nothing else to do. With half of its cores, as usual, the job reached its time limit
  workers: process.env['CI'] ? '100%' : '50%',
  forbidOnly: !!process.env['CI'],
  retries: 0, // a test that passes the second time is a fault that was not looked at
  reporter: [['list'], ['junit', { outputFile: 'test-results/browser.xml' }], ['html', { open: 'never' }]],
  use: {
    baseURL: outside ?? 'http://127.0.0.1:4201',
    locale: 'en-GB',
    timezoneId: 'Europe/Sofia',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  ...(outside
    ? {}
    : {
        webServer: {
          command: 'node localdeployment/local.mjs image',
          url: 'http://127.0.0.1:4201/app/',
          timeout: 300_000,
          reuseExistingServer: !process.env['CI'],
          gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
        },
      }),
});
