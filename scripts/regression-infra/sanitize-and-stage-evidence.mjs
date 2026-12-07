import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

const source = resolve('tests/.runtime/evidence');
const output = resolve('evidence/browser');
const metadataPath = resolve(source, 'metadata.json');
const origin = new URL(process.env.EVIDENCE_TARGET_ORIGIN || '').origin;
const expectedSha = process.env.EVIDENCE_SOURCE_SHA || process.env.GITHUB_SHA;
const junit = resolve('tests/.runtime/playwright-results/regression-junit.xml');
try {
  let xml = await readFile(junit, 'utf8');
  const sensitive = [process.env.POND_TEST_SUPABASE_SERVICE_ROLE_KEY, process.env.POND_TEST_SUPABASE_ANON_KEY,
    process.env.POND_TEST_USER_A_PASSWORD, process.env.POND_TEST_USER_B_PASSWORD, process.env.POND_TEST_EMPTY_PASSWORD,
    process.env.POND_TEST_USER_A_EMAIL, process.env.POND_TEST_USER_B_EMAIL, process.env.POND_TEST_EMPTY_EMAIL].filter(Boolean);
  for (const value of sensitive) xml = xml.split(value).join('[REDACTED]');
  xml = xml.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]')
    .replace(/(apikey[=: ]+)[A-Za-z0-9._-]{20,}/gi, '$1[REDACTED]')
    .replace(/(password["'=:\s]+)[^\s<"']+/gi, '$1[REDACTED]')
    .replace(/(access[_-]?token["'=:\s]+)[^\s<,"'}]+/gi, '$1[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
    .replace(/([?&](?:token|apikey|api_key|access_token|refresh_token)=)[^&\s<"']+/gi, '$1[REDACTED]');
  await mkdir(resolve('evidence'), { recursive: true });
  await writeFile(resolve('evidence/regression-junit.xml'), xml, { mode: 0o600 });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

await mkdir(output, { recursive: true });
let metadata = null;
try { metadata = JSON.parse(await readFile(metadataPath, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw new Error('Screenshot metadata is invalid; no screenshots were staged.'); }
if (metadata && (metadata.schemaVersion !== 1 || !['isolated', 'ephemeral'].includes(metadata.targetKind) || metadata.targetOrigin !== origin || metadata.revision !== expectedSha || !Array.isArray(metadata.captures))) {
  throw new Error('Screenshot metadata does not match the configured disposable target and tested revision.');
}
const captures = [];
for (const item of metadata?.captures || []) {
  const name = item.file;
  if (typeof name !== 'string' || basename(name) !== name || !/^[a-z0-9-]+\.png$/i.test(name)) throw new Error('Screenshot metadata contains an unsafe filename.');
  const file = resolve(source, name);
  const bytes = await readFile(file);
  if (bytes.length < 8 || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('A screenshot is not a valid PNG.');
  if (createHash('sha256').update(bytes).digest('hex') !== item.sha256) throw new Error('Screenshot SHA-256 does not match the metadata.');
  await copyFile(file, resolve(output, name));
  captures.push({ file: name, sha256: item.sha256, project: item.project, viewport: item.viewport, capturedAt: item.capturedAt });
}
await writeFile(resolve(output, 'metadata.json'), `${JSON.stringify({ schemaVersion: 1, targetKind: metadata?.targetKind || process.env.POND_TEST_TARGET_KIND || 'ephemeral', targetOrigin: origin, projectRef: metadata?.projectRef || process.env.POND_TEST_PROJECT_REF || null, revision: expectedSha, captures }, null, 2)}\n`, { mode: 0o600 });
