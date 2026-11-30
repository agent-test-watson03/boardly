import { defineConfig, devices } from '@playwright/test';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'Set TEST_DATABASE_URL to a dedicated PostgreSQL test database before running E2E tests.'
  );
}

const databaseUrl = new URL(testDatabaseUrl);
const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));

if (
  !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
  !/(?:^|[_-])(?:test|e2e)(?:$|[_-])/iu.test(databaseName)
) {
  throw new Error(
    'TEST_DATABASE_URL must use PostgreSQL and a database name containing test or e2e.'
  );
}

const baseURL = 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  outputDir: './test-results',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run db:deploy && npm run dev -- --hostname 127.0.0.1 --port 3100',
    url: baseURL,
    env: {
      DATABASE_URL: testDatabaseUrl,
      NODE_ENV: 'development',
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
