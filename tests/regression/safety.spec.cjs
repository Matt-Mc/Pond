const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('playwright/test');
const {
  validateTargetOrigins,
  assertAppOrigin,
  validateBackendDestination,
  validateFixtureManifest,
  EPHEMERAL_PROJECT_REF,
  EPHEMERAL_APP_ORIGIN,
  EPHEMERAL_SUPABASE_ORIGIN,
} = require('./config.cjs');

const fixture = JSON.parse(fs.readFileSync(path.resolve('tests/regression/fixtures.example.json'), 'utf8'));
const binding = {
  projectRef: fixture.target.projectRef,
  targetKind: 'isolated',
  baseUrl: 'https://preview.example.test',
  supabaseUrl: fixture.target.supabaseUrl,
  userAEmail: fixture.accounts.userA.email,
  userBEmail: fixture.accounts.userB.email,
  emptyEmail: fixture.accounts.empty.email,
};

test('actual Pond production domains and the production Supabase project are rejected', () => {
  const testProject = 'abcdefghijklmnopqrst';
  expect(validateTargetOrigins('https://preview.example.test', `https://${testProject}.supabase.co`, testProject, 'isolated'))
    .toEqual({ baseOrigin: 'https://preview.example.test', supabaseOrigin: `https://${testProject}.supabase.co` });
  for (const localApp of ['https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://app.localhost']) {
    expect(() => validateTargetOrigins(localApp, `https://${testProject}.supabase.co`, testProject, 'isolated')).toThrow(/only in exact ephemeral mode/);
  }
  expect(() => validateTargetOrigins('https://pondsocial.ca', `https://${testProject}.supabase.co`, testProject)).toThrow(/production host/);
  expect(() => validateTargetOrigins('https://www.pondsocial.ca', `https://${testProject}.supabase.co`, testProject)).toThrow(/production host/);
  expect(() => validateTargetOrigins('https://preview.example.test', 'https://qlknhfwqjmcaanxeldyz.supabase.co', 'qlknhfwqjmcaanxeldyz')).toThrow(/production host/);
});

test('ephemeral mode admits only the exact loopback app and Supabase origins', () => {
  expect(validateTargetOrigins(EPHEMERAL_APP_ORIGIN, EPHEMERAL_SUPABASE_ORIGIN, EPHEMERAL_PROJECT_REF, 'ephemeral'))
    .toEqual({ baseOrigin: EPHEMERAL_APP_ORIGIN, supabaseOrigin: EPHEMERAL_SUPABASE_ORIGIN });
  for (const [app, backend, projectRef, kind] of [
    ['http://localhost:4173', EPHEMERAL_SUPABASE_ORIGIN, EPHEMERAL_PROJECT_REF, 'ephemeral'],
    ['http://127.0.0.1:4174', EPHEMERAL_SUPABASE_ORIGIN, EPHEMERAL_PROJECT_REF, 'ephemeral'],
    [EPHEMERAL_APP_ORIGIN, 'http://localhost:54321', EPHEMERAL_PROJECT_REF, 'ephemeral'],
    [EPHEMERAL_APP_ORIGIN, 'http://127.0.0.1:54322', EPHEMERAL_PROJECT_REF, 'ephemeral'],
    ['https://preview.example.test', 'https://abcdefghijklmnopqrst.supabase.co', EPHEMERAL_PROJECT_REF, 'ephemeral'],
    [EPHEMERAL_APP_ORIGIN, EPHEMERAL_SUPABASE_ORIGIN, 'abcdefghijklmnopqrst', 'ephemeral'],
    [EPHEMERAL_APP_ORIGIN, EPHEMERAL_SUPABASE_ORIGIN, EPHEMERAL_PROJECT_REF, 'isolated'],
  ]) {
    expect(() => validateTargetOrigins(app, backend, projectRef, kind)).toThrow();
  }
});

test('unexpected REST, Auth, and Supabase host destinations fail before requests continue', () => {
  const expected = fixture.target.supabaseUrl;
  expect(() => validateBackendDestination('https://other-project.supabase.co/auth/v1/token', expected)).toThrow(/Unexpected backend destination/);
  expect(() => validateBackendDestination('https://api.example.test/rest/v1/posts', expected)).toThrow(/Unexpected backend destination/);
  expect(() => validateBackendDestination('https://wrong.supabase.co/random/resource', expected)).toThrow(/Unexpected backend destination/);
  expect(validateBackendDestination(`${expected}/rest/v1/posts`, expected)).toBe(true);
  expect(validateBackendDestination('https://cdn.example.test/assets/logo.svg', expected)).toBe(false);
  expect(() => validateBackendDestination('http://localhost:54321/rest/v1/posts', EPHEMERAL_SUPABASE_ORIGIN)).toThrow(/Unexpected backend destination/);
});

test('preview redirects to another origin or a production host are rejected before sign-in', () => {
  expect(() => assertAppOrigin('https://www.pondsocial.ca/login', 'https://preview.example.test')).toThrow(/production domain/);
  expect(() => assertAppOrigin('https://other-preview.example.test/login', 'https://preview.example.test')).toThrow(/escaped the configured preview origin/);
  expect(() => assertAppOrigin('https://preview.example.test/login', 'https://preview.example.test')).not.toThrow();
});

test('malformed and cross-project fixture manifests are rejected', () => {
  const malformed = structuredClone(fixture);
  malformed.feed.userA = malformed.feed.userA.slice(0, 10);
  expect(() => validateFixtureManifest(malformed, binding)).toThrow(/at least 11 ordered posts/);

  const mismatched = structuredClone(fixture);
  mismatched.target.projectRef = 'zyxwvutsrqponmlkjihgf';
  expect(() => validateFixtureManifest(mismatched, binding)).toThrow(/projectRef does not match/);

  const wrongBackend = structuredClone(fixture);
  wrongBackend.target.supabaseUrl = 'https://wrong-project.supabase.co';
  expect(() => validateFixtureManifest(wrongBackend, binding)).toThrow(/Supabase URL does not match/);

  const ephemeral = structuredClone(fixture);
  ephemeral.target.kind = 'ephemeral';
  ephemeral.target.projectRef = EPHEMERAL_PROJECT_REF;
  ephemeral.target.supabaseUrl = EPHEMERAL_SUPABASE_ORIGIN;
  expect(validateFixtureManifest(ephemeral, {
    projectRef: EPHEMERAL_PROJECT_REF,
    supabaseUrl: EPHEMERAL_SUPABASE_ORIGIN,
    baseUrl: EPHEMERAL_APP_ORIGIN,
    targetKind: 'ephemeral',
    userAEmail: ephemeral.accounts.userA.email,
    userBEmail: ephemeral.accounts.userB.email,
    emptyEmail: ephemeral.accounts.empty.email,
  })).toBe(true);
});
