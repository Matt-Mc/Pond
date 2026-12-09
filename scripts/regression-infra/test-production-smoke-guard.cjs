const assert = require('node:assert/strict');
const { test } = require('node:test');

const base = {
  status: 'success',
  environment: 'Production',
  ref: 'refs/heads/main',
  sha: 'fe1a7ce6c5d796658baa8344dc0385711b20cf57',
  trustedBaseUrl: 'https://pondsocial.ca',
  deploymentUrl: 'https://pond-34oy9z5ow-mattmcs-projects.vercel.app',
};

test('accepts a valid production deployment URL that differs from the canonical request origin', async () => {
  const { validateProductionSmokeEvidence } = await import('./production-smoke-guard.mjs');
  assert.deepEqual(validateProductionSmokeEvidence(base), {
    trustedOrigin: 'https://pondsocial.ca',
    deploymentUrl: 'https://pond-34oy9z5ow-mattmcs-projects.vercel.app',
    commitSha: base.sha,
  });
});

test('rejects invalid deployment provenance and unsafe deployment URLs', async () => {
  const { validateProductionSmokeEvidence } = await import('./production-smoke-guard.mjs');
  for (const overrides of [
    { status: 'failure' },
    { environment: 'Preview' },
    { ref: 'refs/heads/feature' },
    { sha: 'not-a-commit' },
    { trustedBaseUrl: 'https://attacker.example' },
    { deploymentUrl: 'http://pond-abc.vercel.app' },
    { deploymentUrl: 'https://user:pass@pond-abc.vercel.app' },
    { deploymentUrl: 'https://pond-abc.vercel.app/path' },
    { deploymentUrl: 'https://attacker.example' },
  ]) assert.throws(() => validateProductionSmokeEvidence({ ...base, ...overrides }));
});

test('allows only read-only requests to the configured canonical origin', async () => {
  const { isTrustedReadOnlyRequest } = await import('./production-smoke-guard.mjs');
  assert.equal(isTrustedReadOnlyRequest('https://pondsocial.ca/', 'GET', 'https://pondsocial.ca'), true);
  assert.equal(isTrustedReadOnlyRequest('https://pondsocial.ca/assets/app.js', 'HEAD', 'https://pondsocial.ca'), true);
  assert.equal(isTrustedReadOnlyRequest('https://deployment.vercel.app/', 'GET', 'https://pondsocial.ca'), false);
  assert.equal(isTrustedReadOnlyRequest('https://user:pass@pondsocial.ca/', 'GET', 'https://pondsocial.ca'), false);
  assert.equal(isTrustedReadOnlyRequest('https://pondsocial.ca/logout', 'POST', 'https://pondsocial.ca'), false);
  assert.equal(isTrustedReadOnlyRequest('not a URL', 'GET', 'https://pondsocial.ca'), false);
});
