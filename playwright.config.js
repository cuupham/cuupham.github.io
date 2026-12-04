const { defineConfig } = require('@playwright/test');

const port = process.env.TOBIRIFT_TEST_PORT ?? '4173';
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: 'tests',
  // Browser source is native ESM; preserve its top-level await in Node assertions.
  build: { external: ['**/data/**', '**/src/**'] },
  testMatch: '*.spec.js',
  outputDir: 'tests/test-results/final',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'off',
    launchOptions: {
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--no-proxy-server',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ],
    },
  },
  webServer: {
    command: 'node tests/static-server.js',
    url: baseURL,
    reuseExistingServer: true,
  },
});
