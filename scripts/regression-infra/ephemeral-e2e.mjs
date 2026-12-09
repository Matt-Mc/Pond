import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSupabaseStartFailure } from './safe-diagnostics.mjs';
import { readLocalAuthCategories } from './local-auth-diagnostics.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runtime = resolve(root, 'tests/.runtime');
const projectDir = resolve(runtime, 'supabase-local');
const evidenceEnv = {
  EVIDENCE_TARGET_ORIGIN: 'http://127.0.0.1:4173',
  EVIDENCE_SOURCE_SHA: process.env.GITHUB_SHA || 'local',
  POND_TEST_TARGET_KIND: 'ephemeral',
  POND_TEST_PROJECT_REF: 'pond-regression-local',
};
let server;
let stackStarted = false;
let browserCredentials = {};
const secrets = new Set();
const baseEnvironment = { ...process.env };
for (const key of Object.keys(baseEnvironment)) {
  if (/^SUPABASE_/i.test(key)) delete baseEnvironment[key];
}

function sanitized(value) {
  let text = String(value || '');
  for (const secret of secrets) if (secret) text = text.split(secret).join('[REDACTED]');
  return text
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
    .replace(/(?:sb_secret_|sb_publishable_)[A-Za-z0-9_-]{12,}/g, '[REDACTED_SUPABASE_KEY]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]');
}

function run(command, args, { env = baseEnvironment, quiet = false, silent = false, allowFailure = false } = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { if (silent) return; stdout += chunk; if (!quiet) process.stdout.write(sanitized(chunk)); });
    child.stderr.on('data', (chunk) => { if (silent) return; stderr += chunk; if (!quiet) process.stderr.write(sanitized(chunk)); });
    child.on('error', (error) => rejectRun(silent ? new Error('Supabase CLI could not be started; startup output was suppressed.') : error));
    child.on('close', (code, signal) => {
      if (code === 0 || allowFailure) resolveRun({ code: code ?? 1, stdout, stderr, signal });
      else if (silent) rejectRun(new Error(formatSupabaseStartFailure(code, signal)));
      else rejectRun(new Error(`${command} ${args[0] || ''} exited ${code ?? signal}: ${sanitized(stderr || stdout).trim().split('\n').slice(-12).join('\n')}`));
    });
  });
}

async function waitForApp(url, child, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Static app server stopped before readiness.');
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok && (await response.text()).includes('<html')) return;
    } catch { /* bounded readiness retry */ }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  throw new Error('Static exported app did not become ready on its fixed loopback origin.');
}

async function main() {
  await mkdir(runtime, { recursive: true, mode: 0o700 });
  await run(process.execPath, ['scripts/regression-infra/prepare-ephemeral-project.mjs']);
  const generatedConfig = await readFile(resolve(projectDir, 'supabase/config.toml'), 'utf8');
  const jwtSecret = generatedConfig.match(/^jwt_secret = "([^"]+)"$/m)?.[1];
  if (!jwtSecret) throw new Error('The temporary Supabase configuration omitted its generated JWT secret.');
  secrets.add(jwtSecret);
  stackStarted = true;
  await run('supabase', ['--workdir', projectDir, 'start', '--exclude', 'studio,edge-runtime,logflare,vector,postgres-meta,supavisor'], { silent: true });
  const status = await run('supabase', ['--workdir', projectDir, 'status', '--output', 'env', '--output-format', 'text'], { quiet: true });
  const values = Object.fromEntries(status.stdout.split(/\r?\n/).map((line) => {
    const match = line.match(/^\s*(?:export\s+)?([A-Z_]+)=(.*)\s*$/);
    return match ? [match[1], match[2].trim().replace(/^['"]|['"]$/g, '')] : ['', ''];
  }).filter(([name]) => name));
  const apiUrl = values.API_URL;
  const anonKey = values.ANON_KEY;
  const serviceKey = values.SERVICE_ROLE_KEY;
  if (apiUrl !== 'http://127.0.0.1:54321' || !anonKey || !serviceKey || anonKey === serviceKey) throw new Error('Supabase local status did not provide the exact ephemeral URL and distinct local keys.');
  secrets.add(anonKey); secrets.add(serviceKey);
  const accountPassword = () => randomBytes(24).toString('base64url');
  const suffix = randomUUID().replaceAll('-', '');
  const common = {
    POND_TEST_TARGET_KIND: 'ephemeral',
    POND_TEST_PROJECT_REF: 'pond-regression-local',
    POND_TEST_SUPABASE_URL: apiUrl,
    POND_TEST_SUPABASE_ANON_KEY: anonKey,
    POND_TEST_DATA_DISPOSABLE: '1',
    POND_TEST_USER_A_EMAIL: `user-a-${suffix}@example.test`,
    POND_TEST_USER_B_EMAIL: `user-b-${suffix}@example.test`,
    POND_TEST_EMPTY_EMAIL: `empty-${suffix}@example.test`,
    POND_TEST_USER_A_PASSWORD: accountPassword(),
    POND_TEST_USER_B_PASSWORD: accountPassword(),
    POND_TEST_EMPTY_PASSWORD: accountPassword(),
    POND_TEST_SOURCE_REVISION: process.env.GITHUB_SHA || 'local',
  };
  for (const key of Object.keys(common)) if (key.endsWith('_PASSWORD') || key.endsWith('_EMAIL')) secrets.add(common[key]);
  const seedEnv = { ...baseEnvironment, ...common, POND_TEST_SUPABASE_SERVICE_ROLE_KEY: serviceKey };
  try {
    await run(process.execPath, ['scripts/regression-infra/seed.mjs'], { env: seedEnv });
  } catch (error) {
    if (/auth-list-users failed/.test(error.message)) {
      const categories = await readLocalAuthCategories();
      if (categories.length) console.error(`Local Supabase service categories: ${categories.join(', ')}`);
    }
    throw error;
  }

  const buildEnv = { ...baseEnvironment, EXPO_PUBLIC_SUPABASE_URL: apiUrl, EXPO_PUBLIC_SUPABASE_ANON_KEY: anonKey, POND_BUILD_SOURCE_REVISION: process.env.GITHUB_SHA || 'local' };
  await run('npm', ['run', 'build'], { env: buildEnv });
  server = spawn(process.execPath, ['scripts/regression-infra/serve-web.mjs'], { cwd: root, env: { ...baseEnvironment, POND_WEB_ROOT: resolve(root, 'dist') }, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (chunk) => process.stdout.write(sanitized(chunk)));
  server.stderr.on('data', (chunk) => process.stderr.write(sanitized(chunk)));
  await waitForApp('http://127.0.0.1:4173/', server);

  const browserEnv = { ...baseEnvironment, ...common, POND_TEST_BASE_URL: 'http://127.0.0.1:4173', PLAYWRIGHT_JUNIT_OUTPUT_FILE: 'tests/.runtime/playwright-results/regression-junit.xml' };
  delete browserEnv.POND_TEST_SUPABASE_SERVICE_ROLE_KEY;
  browserCredentials = Object.fromEntries(Object.entries(common).filter(([key]) => key.startsWith('POND_TEST_USER_') || key.startsWith('POND_TEST_EMPTY_') || key === 'POND_TEST_SUPABASE_ANON_KEY'));
  const result = await run('npm', ['run', 'test:regression', '--', '--reporter=junit'], { env: browserEnv, allowFailure: true });
  if (result.code !== 0) process.exitCode = result.code;
}

try {
  await main();
} catch (error) {
  console.error(sanitized(error?.message || error));
  process.exitCode = 1;
} finally {
  if (server && server.exitCode === null) { server.kill('SIGTERM'); await Promise.race([once(server, 'exit'), new Promise((resolveWait) => setTimeout(resolveWait, 3000))]); }
  if (stackStarted) {
    try { await run('supabase', ['--workdir', projectDir, 'stop', '--no-backup', '--project-id', 'pond-regression-local'], { silent: true }); }
    catch (error) { console.error(`Local Supabase cleanup failed: ${sanitized(error.message)}`); process.exitCode = 1; }
  }
  await rm(projectDir, { recursive: true, force: true });
  await rm(resolve(runtime, 'ephemeral-project.json'), { force: true });
  if (process.env.GITHUB_ACTIONS === 'true') {
    try {
      const staged = await run(process.execPath, ['scripts/regression-infra/sanitize-and-stage-evidence.mjs'], { env: { ...baseEnvironment, ...evidenceEnv, ...browserCredentials } , allowFailure: true });
      if (staged.code !== 0) { console.error('Evidence staging failed; no raw runtime report will be uploaded.'); process.exitCode = 1; }
    } catch (error) { console.error(`Evidence staging failed: ${sanitized(error.message)}`); process.exitCode = 1; }
  }
}
