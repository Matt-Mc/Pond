import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { isTrustedReadOnlyRequest, validateProductionSmokeEvidence } from './production-smoke-guard.mjs';

const required = ['POND_PRODUCTION_BASE_URL', 'POND_DEPLOYMENT_STATUS', 'POND_DEPLOYMENT_ENVIRONMENT', 'POND_DEPLOYMENT_REF', 'POND_DEPLOYMENT_SHA', 'POND_DEPLOYMENT_URL'];
for (const name of required) if (!process.env[name]) throw new Error(`Missing production deployment evidence: ${name}.`);
const evidence = validateProductionSmokeEvidence({
  status: process.env.POND_DEPLOYMENT_STATUS,
  environment: process.env.POND_DEPLOYMENT_ENVIRONMENT,
  ref: process.env.POND_DEPLOYMENT_REF,
  sha: process.env.POND_DEPLOYMENT_SHA,
  trustedBaseUrl: process.env.POND_PRODUCTION_BASE_URL,
  deploymentUrl: process.env.POND_DEPLOYMENT_URL,
});
const trustedOrigin = evidence.trustedOrigin;
await mkdir('evidence', { recursive: true });
const browser = await chromium.launch({ headless: true });
const captures = [];
try {
  for (const [name, use] of [['desktop', { viewport: { width: 1365, height: 900 } }], ['mobile', { ...devices['iPhone 13'], browserName: 'chromium' }]]) {
    const context = await browser.newContext({ ...use, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.route('**/*', async route => {
      const request = route.request();
      if (!isTrustedReadOnlyRequest(request.url(), request.method(), trustedOrigin)) return route.abort();
      return route.continue();
    });
    const response = await page.goto(trustedOrigin, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    if (!response || response.status() !== 200 || !response.headers()['content-type']?.toLowerCase().includes('text/html')) throw new Error(`${name} production page did not return same-origin HTML 200.`);
    const revision = await page.locator('meta[name="pond-source-revision"]').getAttribute('content');
    if (revision !== evidence.commitSha) throw new Error(`Production response did not prove intended deployed SHA via build revision metadata (${name}).`);
    await page.getByRole('heading', { name: /^Take it slow\.?\s*Stay close\.$/ }).waitFor({ state: 'visible', timeout: 15_000 });
    await page.getByRole('link', { name: 'Log in', exact: true }).waitFor({ state: 'visible' });
    await page.getByRole('link', { name: 'Create an account', exact: true }).waitFor({ state: 'visible' });
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
    if (dimensions.document > dimensions.viewport + 1) throw new Error(`${name} production landing page has horizontal overflow.`);
    const file = `production-${name}.png`;
    await page.screenshot({ path: `evidence/${file}`, fullPage: true, animations: 'disabled' });
    const sha256 = createHash('sha256').update(await readFile(`evidence/${file}`)).digest('hex');
    captures.push({ file, sha256, viewport: page.viewportSize(), capturedAt: new Date().toISOString() });
    await context.close();
  }
} finally {
  await browser.close();
}
const report = { commit_sha: evidence.commitSha, deployment_ref: process.env.POND_DEPLOYMENT_REF, environment: 'Production', base_url: trustedOrigin, deployment_url: evidence.deploymentUrl, checked_at: new Date().toISOString(), result: 'passed', read_only: true, captures };
await writeFile('evidence/production-smoke.json', `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
console.log(`Production desktop/mobile read-only smoke passed for ${trustedOrigin} at ${evidence.commitSha}.`);
