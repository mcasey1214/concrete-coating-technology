const { defineConfig } = require('@playwright/test');
const path = require('node:path');
const os = require('node:os');
const artifacts = process.env.CCT_TEST_OUTPUT || path.join(os.tmpdir(), 'cct-regression-' + Date.now());
process.env.CCT_TEST_OUTPUT = artifacts;
module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.cjs',
  timeout: 90000,
  expect: { timeout: 8000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  outputDir: path.join(artifacts, 'results'),
  reporter: [['line'], ['json', { outputFile: path.join(artifacts, 'results.json') }]],
  use: { baseURL: 'http://127.0.0.2:4176', actionTimeout:10000, navigationTimeout:30000, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }, { name: 'webkit', use: { browserName: 'webkit' } }],
  webServer: [
    { command: 'node server.cjs', url: 'http://127.0.0.2:4176', reuseExistingServer: !process.env.CI },
    { command: 'node server.cjs --port 4177 --reference 7847ff399cf3a2e45b0eac8c8e52e1435753d4f7', url: 'http://127.0.0.2:4177', reuseExistingServer: !process.env.CI }
  ]
});
