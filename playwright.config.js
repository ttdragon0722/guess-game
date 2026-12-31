import { defineConfig } from '@playwright/test';

const PORT = 8123;
const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  use: { actionTimeout: 5000, channel: 'chrome', baseURL: `http://localhost:${PORT}` },
  webServer: { command: 'node scripts/serve.mjs', port: PORT, env: { PORT: String(PORT) } },
  projects: [
    { name: 'portrait', use: { ...phone, viewport: { width: 390, height: 844 } } },
    { name: 'landscape', use: { ...phone, viewport: { width: 844, height: 390 } } },
  ],
});
