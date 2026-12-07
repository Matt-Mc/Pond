const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

async function captureEvidence(page, fileName, projectName) {
  const dir = path.resolve('tests/.runtime/evidence');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, fileName);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  const sha256 = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  let revision = 'unknown';
  try { revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch {}
  const metadataPath = path.join(dir, 'metadata.json');
  let metadata = {
    schemaVersion: 1,
    targetKind: process.env.POND_TEST_TARGET_KIND,
    targetOrigin: new URL(process.env.POND_TEST_BASE_URL).origin,
    projectRef: process.env.POND_TEST_PROJECT_REF,
    captures: [],
  };
  if (fs.existsSync(metadataPath)) metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  metadata.revision = revision;
  metadata.captures.push({ file: fileName, sha256, project: projectName, viewport: page.viewportSize(), capturedAt: new Date().toISOString() });
  fs.writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`, { mode: 0o600 });
}

module.exports = { captureEvidence };
