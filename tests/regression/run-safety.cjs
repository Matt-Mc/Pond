const { spawnSync } = require('node:child_process');
const path = require('node:path');

const playwrightPackage = require.resolve('playwright/package.json');
const cli = path.join(path.dirname(playwrightPackage), 'cli.js');
const result = spawnSync(process.execPath, [cli, 'test', '-c', 'playwright.regression.config.ts'], {
  cwd: process.cwd(),
  env: { ...process.env, POND_GATE_SAFETY_ONLY: '1' },
  stdio: 'inherit',
});

if (result.error) {
  process.stderr.write(`Could not start Playwright safety gates: ${result.error.message}\n`);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
