import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, devices } from 'playwright';

const required = ['POND_PRODUCTION_BASE_URL', 'POND_DEPLOYMENT_STATUS', 'POND_DEPLOYMENT_ENVIRONMENT', 'POND_DEPLOYMENT_REF', 'POND_DEPLOYMENT_SHA', 'POND_DEPLOYMENT_URL'];
for (const name of required) if (!process.env[name]) throw new Error(`Missing production deployment evidence: ${name}.`);
if (process.env.POND_DEPLOYMENT_STATUS !== 'success' || process.env.POND_DEPLOYMENT_ENVIRONMENT !== 'Production' || !['main', 'refs/heads/main'].includes(process.env.POND_DEPLOYMENT_REF) || !/^[a-f0-9]{40}$/i.test(process.env.POND_DEPLOYMENT_SHA)) {
  throw new Error('Production smoke requires a successful Production deployment of a full main-branch commit SHA.');
}
const trusted = new URL(process.env.POND_PRODUCTION_BASE_URL);
const deployed = new URL(process.env.POND_DEPLOYMENT_URL);
if (trusted.protocol !== 'https:' || deployed.protocol !== 'https:' || trusted.origin !== deployed.origin || trusted.username || trusted.password || trusted.pathname !== '/' || trusted.search || trusted.hash) {
  throw new Error('Deployment status URL does not match the trusted production HTTPS origin.');
}
await mkdir('evidence', { recursive: true });
const browser = await chromium.launch({ headless: true });
const captures = [];
try {
  for (const [name, use] of [['desktop', { viewport: { width: 1365, height: 900 } }], ['mobile', { ...devices['iPhone 13'], browserName: 'chromium' }]]) {
    const context = await browser.newContext({ ...use, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.route('**/*', async route => {
      const request = route.request();
      if (!['GET', 'HEAD'].includes(request.method()) || new URL(request.url()).origin !== trusted.origin) return route.abort();
      return route.continue();
    });
    const response = await page.goto(trusted.origin, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    if (!response || response.status() !== 200 || !response.headers()['content-type']?.toLowerCase().includes('text/html')) throw new Error(`${name} production page did not return same-origin HTML 200.`);
    const revision = await page.locator('meta[name="pond-source-revision"]').getAttribute('content');
    if (revision !== process.env.POND_DEPLOYMENT_SHA) throw new Error(`Production response did not prove intended deployed SHA via build revision metadata (${name}).`);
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
const evidence = { commit_sha: process.env.POND_DEPLOYMENT_SHA, deployment_ref: process.env.POND_DEPLOYMENT_REF, environment: 'Production', base_url: trusted.origin, checked_at: new Date().toISOString(), result: 'passed', read_only: true, captures };
await writeFile('evidence/production-smoke.json', `${JSON.stringify(evidence, null, 2)}\n`, { mode: 0o600 });
console.log(`Production desktop/mobile read-only smoke passed for ${trusted.origin} at ${process.env.POND_DEPLOYMENT_SHA}.`);
