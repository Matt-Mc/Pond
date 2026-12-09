const fs = require('node:fs');
const { isIP } = require('node:net');
const path = require('node:path');

const REQUIRED_ENV = [
  'POND_TEST_BASE_URL', 'POND_TEST_PROJECT_REF', 'POND_TEST_SUPABASE_URL', 'POND_TEST_SUPABASE_ANON_KEY',
  'POND_TEST_USER_A_EMAIL', 'POND_TEST_USER_A_PASSWORD',
  'POND_TEST_USER_B_EMAIL', 'POND_TEST_USER_B_PASSWORD',
  'POND_TEST_EMPTY_EMAIL', 'POND_TEST_EMPTY_PASSWORD',
];
const FIXTURE_PATH = path.resolve('tests/.runtime/fixtures.json');
const PRODUCTION_PROJECT_REF = 'qlknhfwqjmcaanxeldyz';
const EPHEMERAL_PROJECT_REF = 'pond-regression-local';
const EPHEMERAL_APP_ORIGIN = 'http://127.0.0.1:4173';
const EPHEMERAL_SUPABASE_ORIGIN = 'http://127.0.0.1:54321';
const PRODUCTION_DOMAINS = ['pondsocial.ca', 'pond.social'];
const BACKEND_PATH = /^\/(?:auth|rest|storage|functions|realtime|graphql)\/v1(?:\/|$)/;

function isProductionHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return PRODUCTION_DOMAINS.some(domain => host === domain || host.endsWith(`.${domain}`));
}

function isLoopbackOrIpHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '').replace(/^\[(.*)\]$/, '$1');
  return host === 'localhost' || host.endsWith('.localhost') || Boolean(isIP(host));
}

function validateTargetOrigins(baseUrl, supabaseUrl, projectRef, targetKind = 'isolated') {
  let base;
  let supabase;
  try {
    base = new URL(baseUrl);
    supabase = new URL(supabaseUrl);
  } catch {
    throw new Error('POND_TEST_BASE_URL and POND_TEST_SUPABASE_URL must be absolute URLs.');
  }

  for (const [url, name] of [[base, 'POND_TEST_BASE_URL'], [supabase, 'POND_TEST_SUPABASE_URL']]) {
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error(`${name} must be a clean origin without credentials, path, query, or fragment.`);
    }
  }
  if (isProductionHost(base.hostname) || supabase.hostname === `${PRODUCTION_PROJECT_REF}.supabase.co`) {
    throw new Error('Refusing to run against the Pond production host.');
  }
  if (targetKind === 'ephemeral') {
    if (projectRef !== EPHEMERAL_PROJECT_REF || base.origin !== EPHEMERAL_APP_ORIGIN || supabase.origin !== EPHEMERAL_SUPABASE_ORIGIN) {
      throw new Error('Ephemeral mode requires project pond-regression-local, app http://127.0.0.1:4173, and Supabase http://127.0.0.1:54321 exactly.');
    }
    return { baseOrigin: base.origin, supabaseOrigin: supabase.origin };
  }
  if (targetKind !== 'isolated') throw new Error('POND_TEST_TARGET_KIND must be isolated or ephemeral.');
  if (base.protocol !== 'https:' || supabase.protocol !== 'https:' || supabase.port) {
    throw new Error('Hosted isolated targets must use HTTPS; HTTP is reserved for exact ephemeral loopback origins.');
  }
  if (isLoopbackOrIpHost(base.hostname)) {
    throw new Error('Loopback and IP app origins are allowed only in exact ephemeral mode.');
  }
  if (!/^[a-z0-9]{20}$/.test(projectRef || '') || supabase.hostname !== `${projectRef}.supabase.co`) {
    throw new Error('POND_TEST_PROJECT_REF must identify the configured isolated Supabase target.');
  }
  return { baseOrigin: base.origin, supabaseOrigin: supabase.origin };
}

function assertAppOrigin(requestUrl, expectedOrigin) {
  const actual = new URL(requestUrl);
  const expected = new URL(expectedOrigin);
  if (isProductionHost(actual.hostname)) {
    throw new Error('Browser navigation to a Pond production domain was blocked.');
  }
  if (actual.origin !== expected.origin) {
    throw new Error(`Browser navigation escaped the configured preview origin (${actual.origin}).`);
  }
}

function validateBackendDestination(requestUrl, expectedOrigin) {
  const actual = new URL(requestUrl);
  const expected = new URL(expectedOrigin);
  const backendDestination = BACKEND_PATH.test(actual.pathname) || actual.hostname.endsWith('.supabase.co');
  if (!backendDestination) return false;
  const wsProtocol = expected.protocol === 'https:' ? 'wss:' : 'ws:';
  const sameBackend = actual.origin === expected.origin || (actual.protocol === wsProtocol && actual.host === expected.host);
  if (!sameBackend) {
    throw new Error(`Unexpected backend destination blocked before request (${actual.origin}).`);
  }
  return true;
}

function validateFixtureManifest(fixtures, binding) {
  const emailBinding = {
    POND_TEST_USER_A_EMAIL: binding?.userAEmail,
    POND_TEST_USER_B_EMAIL: binding?.userBEmail,
    POND_TEST_EMPTY_EMAIL: binding?.emptyEmail,
  };
  validateFixtures(fixtures, emailBinding);
  if (fixtures.target?.isolated !== true) throw new Error('Fixture manifest must confirm target.isolated=true.');
  if (fixtures.target?.kind && fixtures.target.kind !== binding?.targetKind) {
    throw new Error('Fixture manifest target.kind does not match the configured target mode.');
  }
  if (binding?.targetKind === 'ephemeral' && fixtures.target?.kind !== 'ephemeral') {
    throw new Error('Ephemeral fixture manifest must confirm target.kind=ephemeral.');
  }
  if (!binding?.projectRef || fixtures.target?.projectRef !== binding.projectRef) {
    throw new Error('Fixture manifest projectRef does not match the configured isolated project.');
  }
  if (!fixtures.target?.supabaseUrl) throw new Error('Fixture manifest target.supabaseUrl is required.');
  let fixtureOrigin;
  try { fixtureOrigin = new URL(fixtures.target.supabaseUrl).origin; }
  catch { throw new Error('Fixture manifest target.supabaseUrl must be a valid absolute URL.'); }
  if (!binding?.supabaseUrl || fixtureOrigin !== new URL(binding.supabaseUrl).origin) {
    throw new Error('Fixture manifest Supabase URL does not match the configured backend.');
  }
  if (binding.baseUrl && binding.targetKind) {
    validateTargetOrigins(binding.baseUrl, fixtures.target.supabaseUrl, binding.projectRef, binding.targetKind);
  }
  return true;
}

function loadRegressionConfig(env = process.env) {
  const missing = REQUIRED_ENV.filter(name => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Regression suite requires isolated preview configuration. Missing: ${missing.join(', ')}.`);
  }
  if (!['isolated', 'ephemeral'].includes(env.POND_TEST_TARGET_KIND)) {
    throw new Error('Set POND_TEST_TARGET_KIND=isolated for a disposable hosted preview or ephemeral for the exact loopback stack.');
  }
  const targetKind = env.POND_TEST_TARGET_KIND;
  const origins = validateTargetOrigins(env.POND_TEST_BASE_URL, env.POND_TEST_SUPABASE_URL, env.POND_TEST_PROJECT_REF, targetKind);

  let fixtures;
  try {
    fixtures = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  } catch (error) {
    throw new Error(`Missing or invalid isolated fixture manifest at ${FIXTURE_PATH}: ${error.message}`);
  }
  validateFixtureManifest(fixtures, {
    projectRef: env.POND_TEST_PROJECT_REF,
    targetKind,
    baseUrl: origins.baseOrigin,
    supabaseUrl: origins.supabaseOrigin,
    userAEmail: env.POND_TEST_USER_A_EMAIL,
    userBEmail: env.POND_TEST_USER_B_EMAIL,
    emptyEmail: env.POND_TEST_EMPTY_EMAIL,
  });

  return {
    baseUrl: origins.baseOrigin,
    supabaseUrl: origins.supabaseOrigin,
    projectRef: env.POND_TEST_PROJECT_REF,
    targetKind,
    anonKey: env.POND_TEST_SUPABASE_ANON_KEY,
    sourceRevision: env.POND_TEST_SOURCE_REVISION || 'unknown',
    fixtures,
    accounts: {
      userA: { email: env.POND_TEST_USER_A_EMAIL, password: env.POND_TEST_USER_A_PASSWORD, id: fixtures.accounts.userA.id },
      userB: { email: env.POND_TEST_USER_B_EMAIL, password: env.POND_TEST_USER_B_PASSWORD, id: fixtures.accounts.userB.id },
      empty: { email: env.POND_TEST_EMPTY_EMAIL, password: env.POND_TEST_EMPTY_PASSWORD, id: fixtures.accounts.empty.id },
    },
  };
}

function validateFixtures(f, env = {}) {
  const errors = [];
  if (f?.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  for (const account of ['userA', 'userB', 'empty']) {
    const envName = account === 'userA' ? 'POND_TEST_USER_A_EMAIL' : account === 'userB' ? 'POND_TEST_USER_B_EMAIL' : 'POND_TEST_EMPTY_EMAIL';
    const value = f?.accounts?.[account];
    if (!value || typeof value.id !== 'string' || !value.id) errors.push(`accounts.${account}.id is required`);
    if (value?.email && env[envName] && value.email !== env[envName]) errors.push(`accounts.${account}.email must match its configured account`);
  }
  if (typeof f?.accounts?.userB?.displayName !== 'string' || !f.accounts.userB.displayName) {
    errors.push('accounts.userB.displayName is required');
  }
  for (const account of ['userA', 'userB']) {
    const post = f?.posts?.[account];
    if (!post || typeof post.id !== 'string' || !post.id) errors.push(`posts.${account}.id is required`);
    if (!post || typeof post.content !== 'string' || !post.content) errors.push(`posts.${account}.content is required`);
  }
  const firstPage = f?.feed?.userA;
  if (!Array.isArray(firstPage) || firstPage.length < 11) {
    errors.push('feed.userA must contain at least 11 ordered posts to exercise real paging');
  } else {
    const ids = new Set();
    for (const [index, post] of firstPage.entries()) {
      if (!post?.id || !post?.content || !Number.isFinite(Date.parse(post?.createdAt))) {
        errors.push(`feed.userA[${index}] requires id, content and valid createdAt`);
      }
      if (ids.has(post?.id)) errors.push(`feed.userA contains duplicate id ${post.id}`);
      ids.add(post?.id);
      if (index && Date.parse(firstPage[index - 1].createdAt) < Date.parse(post.createdAt)) {
        errors.push('feed.userA must be ordered newest to oldest');
      }
    }
  }
  const secondFeed = f?.feed?.userB;
  if (!Array.isArray(secondFeed) || !secondFeed.some(post => post?.id === f?.posts?.userA?.id && post?.content === f?.posts?.userA?.content)) {
    errors.push('feed.userB must contain posts.userA so the second account visibility flow is exercised');
  }
  if (Array.isArray(firstPage) && !firstPage.some(post => post?.id === f?.posts?.userB?.id && post?.content === f?.posts?.userB?.content)) {
    errors.push('feed.userA must contain posts.userB so the friend feed and comment/reaction flow is exercised');
  }
  if (f?.relationship?.userA_userB !== 'accepted') errors.push('relationship.userA_userB must be accepted');
  if (errors.length) throw new Error(`Invalid fixtures.json: ${errors.join('; ')}.`);
}

module.exports = {
  loadRegressionConfig,
  validateFixtures,
  validateFixtureManifest,
  validateTargetOrigins,
  assertAppOrigin,
  validateBackendDestination,
  isProductionHost,
  isLoopbackOrIpHost,
  EPHEMERAL_PROJECT_REF,
  EPHEMERAL_APP_ORIGIN,
  EPHEMERAL_SUPABASE_ORIGIN,
  REQUIRED_ENV,
  FIXTURE_PATH,
};
