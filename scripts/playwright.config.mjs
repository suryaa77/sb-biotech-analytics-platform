import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './scripts',
  testMatch: 'browser-validation.spec.mjs',
  timeout: 180000,
  use: {
    headless: true,
    viewport: { width: 1400, height: 900 },
  },
});
