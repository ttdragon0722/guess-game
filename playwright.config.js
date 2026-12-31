import { defineConfig } from '@playwright/test';

const PORT = 8123;
// 測試預設當作看過導覽,導覽自己的測試會清掉。
const storageState = {
  cookies: [],
  origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'guess-game:tour-seen', value: 'true' }] }],
};
const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  use: { storageState, actionTimeout: 5000, channel: 'chrome', baseURL: `http://localhost:${PORT}` },
  webServer: { command: 'node scripts/serve.mjs', port: PORT, env: { PORT: String(PORT) } },
  projects: [
    { name: 'portrait', use: { ...phone, viewport: { width: 390, height: 844 } } },
    { name: 'landscape', use: { ...phone, viewport: { width: 844, height: 390 } } },
  ],
});
