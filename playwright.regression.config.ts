import { defineConfig, devices } from 'playwright/test';

const gateSelfTest = process.env.POND_GATE_SELF_TEST === '1';
const safetyOnly = process.env.POND_GATE_SAFETY_ONLY === '1';
const regression = gateSelfTest || safetyOnly
  ? undefined
  : require('./tests/regression/config.cjs').loadRegressionConfig();

export default defineConfig({
  testDir: './tests/regression',
  testMatch: gateSelfTest ? '**/gate-self-test.cjs' : safetyOnly ? '**/safety.spec.cjs' : '**/*.spec.cjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  outputDir: 'tests/.runtime/playwright-results',
  forbidOnly: true,
  use: gateSelfTest || safetyOnly ? {} : {
    baseURL: regression!.baseUrl,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    serviceWorkers: 'block',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    ignoreHTTPSErrors: false,
  },
  projects: gateSelfTest ? [
    { name: 'gate-self-test', testMatch: '**/gate-self-test.cjs', use: {} },
  ] : safetyOnly ? [
    { name: 'safety-gates', testMatch: '**/safety.spec.cjs', use: {} },
  ] : [
    { name: 'safety-gates', testMatch: '**/safety.spec.cjs', use: {} },
    { name: 'desktop-chromium', testIgnore: '**/safety.spec.cjs', use: { ...devices['Desktop Chrome'], viewport: { width: 1365, height: 900 } } },
    { name: 'mobile-chromium', testIgnore: '**/safety.spec.cjs', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  metadata: gateSelfTest ? { controlledSafetyTest: true } : safetyOnly ? { safetyGatesOnly: true } : {
    targetKind: regression!.targetKind,
    target: regression!.baseUrl,
    projectRef: regression!.projectRef,
    sourceRevision: regression!.sourceRevision,
    fixtureSchemaVersion: regression!.fixtures.schemaVersion,
  },
});
