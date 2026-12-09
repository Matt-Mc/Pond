const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(__dirname, '../dist');
const outDir = path.resolve(process.env.POND_QA_OUT || path.resolve(__dirname, '../.expo/qa-smoke'));
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(dist, 'index.html');
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

(async () => {
  assert.ok(fs.existsSync(path.join(dist, 'index.html')), 'dist/index.html must exist (run npm run build first)');
  assert.ok(fs.existsSync(path.join(dist, 'sw.js')), 'dist/sw.js must exist');
  assert.ok(fs.existsSync(path.join(dist, 'manifest.json')), 'dist/manifest.json must exist');

  const { server, url } = await startStaticServer();
  const browser = await chromium.launch();
  const errors = [];
  const attachErrorListeners = (page) => {
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
  };

  try {
    // 1. Desktop landing, interactive catch-up preview, legal screens, and auth form
    const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    attachErrorListeners(desktop);
    await desktop.goto(url, { waitUntil: 'networkidle' });
    await desktop.getByText('Take it slow').waitFor({ timeout: 15000 });
    await desktop.getByText('A sample catch-up').waitFor();
    await desktop.getByRole('button', { name: 'Mark caught up' }).click();
    await desktop.getByText('You’re all caught up.').waitFor();
    await desktop.screenshot({ path: path.join(outDir, 'landing-desktop.png') });

    // Privacy Policy & Terms of Use
    await desktop.getByRole('button', { name: 'Privacy Policy' }).click();
    await desktop.getByText('The Short Version').waitFor();
    await desktop.getByRole('button', { name: 'Back' }).click();
    await desktop.getByRole('button', { name: 'Terms of Use' }).click();
    await desktop.getByText('Quick Summary').waitFor();
    await desktop.getByRole('button', { name: 'Back' }).click();

    // Login / Signup route and form validation
    await desktop.goto(`${url}/login`, { waitUntil: 'networkidle' });
    await desktop.getByText('Welcome back').waitFor({ timeout: 10000 });
    await desktop.getByRole('button', { name: 'Create account' }).click();
    await desktop.getByText('Create your account').waitFor();
    await desktop.getByLabel('Email', { exact: true }).fill('test@example.com');
    await desktop.getByLabel('Password', { exact: true }).fill('password123');
    await desktop.getByLabel('Confirm password', { exact: true }).fill('mismatch');
    await desktop.getByText('Create account with email').click();
    await desktop.getByText('Your passwords do not match.').waitFor();
    await desktop.screenshot({ path: path.join(outDir, 'login-desktop.png') });

    // 2. Mobile viewport check + slow-social-media static page
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    attachErrorListeners(mobile);
    await mobile.goto(url, { waitUntil: 'networkidle' });
    await mobile.getByText('Take it slow').waitFor({ timeout: 15000 });
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    assert.equal(overflow, false, 'Mobile landing should not horizontally overflow');
    await mobile.screenshot({ path: path.join(outDir, 'landing-mobile.png') });

    const manifestRes = await mobile.request.get(`${url}/manifest.json`);
    assert.equal(manifestRes.status(), 200);
    const manifest = await manifestRes.json();
    assert.ok(manifest.name && manifest.icons?.length > 0, 'PWA manifest is valid');

    assert.equal(errors.length, 0, `Unexpected browser errors:\n${errors.join('\n')}`);
    console.log('PASS: Desktop + mobile built web app smoke checks passed with 0 errors.');
  } finally {
    await browser.close();
    server.close();
  }
})();
