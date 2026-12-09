const { test: baseTest, expect } = require('playwright/test');
const { loadRegressionConfig } = require('./config.cjs');
const { installBackendGuard } = require('./backend-guard.cjs');
const { writeFailureEvidence } = require('./failure-evidence.cjs');

const config = loadRegressionConfig();
const test = baseTest.extend({
  backendGuard: async ({ context }, use, testInfo) => {
    const pageStats = { pageErrors: 0, consoleErrors: 0, failedRequests: 0 };
    context.on('page', page => {
      page.on('pageerror', () => { pageStats.pageErrors += 1; });
      page.on('console', message => { if (message.type() === 'error') pageStats.consoleErrors += 1; });
      page.on('requestfailed', () => { pageStats.failedRequests += 1; });
    });
    const guard = installBackendGuard(context, { appOrigin: config.baseUrl, backendOrigin: config.supabaseUrl });
    await use(guard);
    const cleanupFailures = await guard.cleanup();
    const failed = testInfo.status !== testInfo.expectedStatus || guard.violation || cleanupFailures.length;
    if (failed) {
      writeFailureEvidence({
        config,
        testInfo,
        page: context.pages()[0],
        backendBlocked: Boolean(guard.violation),
        cleanupFailures,
        pageStats,
      });
      await Promise.all(context.pages().map(async page => {
        await page.locator('input[type="password"],input[type="email"],input[autocomplete="current-password"],input[autocomplete="username"]')
          .evaluateAll(inputs => inputs.forEach(input => {
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          })).catch(() => {});
        await page.close().catch(() => {});
      }));
    }
    guard.assertSafe();
    if (cleanupFailures.length) throw new Error('Isolated test data cleanup failed; see sanitized failure evidence.');
  },
});

module.exports = { test, expect, config };
