// End-to-end tests run on fake demo data only (?demo=1), on an iPhone (WebKit) and an Android phone (Chromium).
//
// Tests run one at a time (workers: 1). Measured on this computer, 22.12.2026: when several browsers start
// in parallel, everything (all browsers at once) freezes for 10-40 seconds and tests time out. A server log
// showed no requests at all during the freeze, and the same server under the same load without browsers
// answered in under 120 ms. One at a time: 14/14 on every run.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8090',
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node tools/serve.mjs 8090',
    url: 'http://127.0.0.1:8090/index.html',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 14'] } },
    { name: 'android-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
