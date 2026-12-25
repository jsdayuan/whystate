import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5179';
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  use: { baseURL, viewport: { width: 1440, height: 960 }, trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm exec vite demo --mode test --host 127.0.0.1 --port 5179 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
});
