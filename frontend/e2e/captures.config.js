import { defineConfig, devices } from '@playwright/test';
import base from '../playwright.config.js';

// Regera as imagens do README em docs/ com dados recém-semeados (npm run e2e:captures)
export default defineConfig({
  ...base,
  testDir: './captures',
  testMatch: '**/*.capture.js',
  outputDir: '../test-results',
  retries: 0,
  reporter: 'list',
  projects: [{ name: 'captures', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
});
