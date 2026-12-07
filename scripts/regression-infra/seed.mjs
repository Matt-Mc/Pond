import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { requireRegressionEnvironment } from './guard.mjs';
import { formatHttpFailure, formatSdkFailure } from './safe-diagnostics.mjs';
import { createClient } from '@supabase/supabase-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fixturePath = resolve(root, 'tests/.runtime/fixtures.json');
const target = requireRegressionEnvironment();
const serviceKey = process.env.POND_TEST_SUPABASE_SERVICE_ROLE_KEY;
const api = (path) => `${target.baseUrl}${path}`;
const admin = createClient(target.baseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

async function request(path, { operation, method = 'GET', body, headers = {}, allowNotFound = false } = {}) {
  const response = await fetch(api(path), {
    method,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (allowNotFound && response.status === 404) return null;
  if (!response.ok) {
    let errorBody = null;
    try { errorBody = await response.json(); } catch { /* response details stay suppressed */ }
    throw new Error(formatHttpFailure(operation, response.status, errorBody));
  }
  if (response.status === 204) return null;
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}

async function allAuthUsers() {
  const users = [];
  for (let page = 1; page <= 100; page += 1) {
    const result = await request(`/auth/v1/admin/users?page=${page}&per_page=1000`, { operation: 'auth-list-users' });
    const batch = Array.isArray(result?.users) ? result.users : [];
    users.push(...batch);
    if (batch.length < 1000) return users;
  }
  throw new Error('Auth user listing exceeded the safety page limit.');
}

async function validateSchema() {
  for (const table of ['profiles', 'profile_settings', 'posts', 'friendships', 'personal_ponds', 'post_reactions', 'post_comments']) {
    await request(`/rest/v1/${table}?select=*&limit=0`, { operation: `schema-check:${table}` });
  }
  await request('/storage/v1/bucket/post-images', { operation: 'schema-check:post-images-bucket' });
}

async function deleteFixtureAccount(user, password) {
  const account = createClient(target.baseUrl, process.env.POND_TEST_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: session, error: signInError } = await account.auth.signInWithPassword({ email: user.email, password });
  if (signInError || session?.user?.id !== user.id) {
    if (signInError) throw new Error(`${formatSdkFailure('fixture-cleanup:sign-in', signInError)} Safe account cleanup stopped.`);
    throw new Error('Could not authenticate the configured fixture account for safe cleanup; no account deletion was forced.');
  }

  for (let batch = 0; batch < 1000; batch += 1) {
    const { data, error } = await account.rpc('delete_my_account', { expected_user_id: user.id });
    if (error) throw new Error(`${formatSdkFailure('fixture-cleanup:delete-rpc', error)} No direct Auth deletion was attempted.`);
    if (data?.deleted === true) return;
    const bucket = data?.bucket;
    const paths = data?.paths;
    if (!['post-images', 'profile-pictures'].includes(bucket) || !Array.isArray(paths) || paths.length === 0 || paths.length > 100) {
      throw new Error('The account-deletion RPC returned an invalid storage batch; account deletion stopped.');
    }
    for (const path of paths) {
      if (typeof path !== 'string' || !path.startsWith(`${user.id}/`) || path.split('/').some((part) => !part || part === '.' || part === '..')) {
        throw new Error('The account-deletion RPC returned an out-of-scope storage path; account deletion stopped.');
      }
    }
    const { error: removeError } = await admin.storage.from(bucket).remove(paths);
    if (removeError) throw new Error(`${formatSdkFailure(`fixture-cleanup:storage:${bucket}`, removeError)} Account deletion stopped.`);
  }
  throw new Error('Fixture account cleanup exceeded the bounded storage-batch limit.');
}

async function removeOldFixtures(users, configuredAccounts) {
  const selected = users.map((user) => {
    const config = configuredAccounts.find((item) => item.email.toLowerCase() === user.email?.toLowerCase());
    if (!config) throw new Error('An existing Auth user did not match a configured fixture account.');
    if (user.user_metadata?.pond_regression_fixture !== true) {
      throw new Error('A configured email is already used by a non-fixture Auth account; no account was removed.');
    }
    return { user, password: config.password };
  });
  for (const item of selected) {
    await deleteFixtureAccount(item.user, item.password);
  }
}

async function createUser(email, password, displayName) {
  const user = await request('/auth/v1/admin/users', {
    operation: 'auth-create-user',
    method: 'POST',
    body: { email, password, email_confirm: true, user_metadata: { display_name: displayName, pond_regression_fixture: true } },
  });
  if (!user?.id) throw new Error('Supabase Auth created no user ID.');
  return user.id;
}

async function insert(table, rows, select = '', onConflict = '') {
  const params = new URLSearchParams();
  if (select) params.set('select', select);
  if (onConflict) params.set('on_conflict', onConflict);
  const query = params.size ? `?${params}` : '';
  const result = await request(`/rest/v1/${table}${query}`, {
    operation: `insert:${table}`,
    method: 'POST',
    body: rows,
    headers: { Prefer: `${onConflict ? 'resolution=merge-duplicates,' : ''}${select ? 'return=representation' : 'return=minimal'}` },
  });
  return result;
}

async function main() {
  await validateSchema();
  const fixtureEmails = new Set([
    process.env.POND_TEST_USER_A_EMAIL.trim().toLowerCase(),
    process.env.POND_TEST_USER_B_EMAIL.trim().toLowerCase(),
    process.env.POND_TEST_EMPTY_EMAIL.trim().toLowerCase(),
  ]);
  const configuredAccounts = [
    { email: process.env.POND_TEST_USER_A_EMAIL, password: process.env.POND_TEST_USER_A_PASSWORD },
    { email: process.env.POND_TEST_USER_B_EMAIL, password: process.env.POND_TEST_USER_B_PASSWORD },
    { email: process.env.POND_TEST_EMPTY_EMAIL, password: process.env.POND_TEST_EMPTY_PASSWORD },
  ];
  const existing = (await allAuthUsers()).filter((user) => fixtureEmails.has(user.email?.toLowerCase()));
  await removeOldFixtures(existing, configuredAccounts);

  const accounts = {
    userA: await createUser(process.env.POND_TEST_USER_A_EMAIL, process.env.POND_TEST_USER_A_PASSWORD, 'Regression User A'),
    userB: await createUser(process.env.POND_TEST_USER_B_EMAIL, process.env.POND_TEST_USER_B_PASSWORD, 'Regression User B'),
    empty: await createUser(process.env.POND_TEST_EMPTY_EMAIL, process.env.POND_TEST_EMPTY_PASSWORD, 'Regression Empty'),
  };

  await insert('profiles', [
    { id: accounts.userA, display_name: 'Regression User A' },
    { id: accounts.userB, display_name: 'Regression User B' },
    { id: accounts.empty, display_name: 'Regression Empty' },
  ], '', 'id');
  await insert('profile_settings', [
    { user_id: accounts.userA, show_own_posts_in_feed: true, show_email: false },
    { user_id: accounts.userB, show_own_posts_in_feed: true, show_email: false },
    { user_id: accounts.empty, show_own_posts_in_feed: true, show_email: false },
  ], '', 'user_id');

  const friendshipRows = await insert('friendships', [{
    user_id_1: accounts.userA,
    user_id_2: accounts.userB,
    requester_id: accounts.userA,
    status: 'accepted',
  }], 'id');
  const friendshipId = friendshipRows?.[0]?.id;
  if (!friendshipId) throw new Error('The isolated project did not create the fixture friendship.');

  const pondRows = await insert('personal_ponds', [{ owner_id: accounts.userA, name: 'Regression Pond', friendship_ids: [friendshipId] }], 'id');
  const pondId = pondRows?.[0]?.id;
  if (!pondId) throw new Error('The isolated project did not create the fixture Pond.');

  const photoPath = `${accounts.userA}/release-regression.jpg`;
  const image = await readFile(resolve(root, 'scripts/fixtures/quivira-sunset.jpg'));
  const response = await fetch(api(`/storage/v1/object/post-images/${photoPath}`), {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'content-type': 'image/jpeg',
      'x-upsert': 'true',
      'cache-control': '0',
    },
    body: image,
  });
  if (!response.ok) {
    let errorBody = null;
    try { errorBody = await response.json(); } catch { /* response details stay suppressed */ }
    throw new Error(formatHttpFailure('storage-upload:post-images', response.status, errorBody));
  }

  const now = new Date();
  const postSpecs = [
    { user: 'userB', content: 'Feed item 11', minutesAgo: 2 },
    { user: 'userA', content: 'Feed item 10', minutesAgo: 4, photo: true },
    { user: 'userB', content: 'Feed item 9', minutesAgo: 6 },
    { user: 'userA', content: 'Feed item 8', minutesAgo: 8 },
    { user: 'userB', content: 'Feed item 7', minutesAgo: 10 },
    { user: 'userA', content: 'Feed item 6', minutesAgo: 12 },
    { user: 'userB', content: 'Feed item 5', minutesAgo: 14 },
    { user: 'userA', content: 'Feed item 4', minutesAgo: 16 },
    { user: 'userA', content: 'Feed item 3', minutesAgo: 24 * 60 + 2 },
    { user: 'userB', content: 'Feed item 2', minutesAgo: 24 * 60 + 4 },
    { user: 'userA', content: 'Feed item 1', minutesAgo: 24 * 60 + 6 },
  ];
  const postRows = await insert('posts', postSpecs.map((spec) => ({
    user_id: accounts[spec.user],
    content: spec.content,
    image_url: spec.photo ? [photoPath] : null,
    created_at: new Date(now.getTime() - spec.minutesAgo * 60_000).toISOString(),
  })), 'id,user_id,content,image_url,created_at');
  if (!Array.isArray(postRows) || postRows.length !== postSpecs.length) throw new Error('The isolated project did not create all eleven ordered feed posts.');
  // The production insert trigger counts CURRENT_DATE, even for backdated fixtures.
  // Reconstruct history only for the two newly created disposable identities.
  for (const userId of [accounts.userA, accounts.userB]) {
    await request('/rest/v1/posting_history?user_id=eq.' + encodeURIComponent(userId), { operation: 'delete:posting-history', method: 'DELETE' });
    const counts = new Map();
    for (const post of postRows.filter(row => row.user_id === userId)) {
      const date = new Date(post.created_at).toISOString().slice(0, 10);
      counts.set(date, (counts.get(date) || 0) + 1);
    }
    const history = [...counts].map(([post_date, post_count]) => ({ user_id: userId, post_date, post_count }));
    await insert('posting_history', history);
    const observed = await request('/rest/v1/posting_history?user_id=eq.' + encodeURIComponent(userId) + '&select=post_date,post_count', { operation: 'verify:posting-history' });
    if (!Array.isArray(observed) || observed.length !== history.length || observed.some(row => counts.get(row.post_date) !== row.post_count)) {
      throw new Error('Disposable fixture posting history did not match seeded UTC dates.');
    }
  }
  const feedEntries = postRows.map((post) => ({ id: post.id, content: post.content, createdAt: new Date(post.created_at).toISOString() }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const postA = postRows.find((post) => post.user_id === accounts.userA && post.content === 'Feed item 10');
  const postB = postRows.find((post) => post.user_id === accounts.userB && post.content === 'Feed item 11');
  if (!postA || !postB) throw new Error('Seeded feed rows do not satisfy the cross-account contract.');

  await insert('post_reactions', [{ post_id: postA.id, user_id: accounts.userB, emoji: '❤️' }]);
  await insert('post_comments', [{ post_id: postA.id, user_id: accounts.userB, content: 'Regression fixture comment' }]);

  const manifest = {
    schemaVersion: 1,
    target: { isolated: true, kind: process.env.POND_TEST_TARGET_KIND, supabaseUrl: target.baseUrl, projectRef: target.projectRef },
    generatedAt: now.toISOString(),
    accounts: {
      userA: { id: accounts.userA, email: process.env.POND_TEST_USER_A_EMAIL, displayName: 'Regression User A' },
      userB: { id: accounts.userB, email: process.env.POND_TEST_USER_B_EMAIL, displayName: 'Regression User B' },
      empty: { id: accounts.empty, email: process.env.POND_TEST_EMPTY_EMAIL, displayName: 'Regression Empty' },
    },
    relationship: { userA_userB: 'accepted', friendshipId },
    personalPondId: pondId,
    posts: {
      userA: postA,
      userB: postB,
    },
    feed: { userA: feedEntries, userB: feedEntries },
    storagePath: photoPath,
  };
  await mkdir(dirname(fixturePath), { recursive: true });
  await writeFile(fixturePath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const validatorEnv = {
    POND_TEST_BASE_URL: process.env.POND_TEST_TARGET_KIND === 'ephemeral' ? 'http://127.0.0.1:4173' : 'https://fixture-validation.invalid',
    POND_TEST_PROJECT_REF: target.projectRef,
    POND_TEST_TARGET_KIND: process.env.POND_TEST_TARGET_KIND,
    POND_TEST_SUPABASE_URL: target.baseUrl,
    POND_TEST_SUPABASE_ANON_KEY: 'fixture-validator-placeholder',
    POND_TEST_USER_A_EMAIL: process.env.POND_TEST_USER_A_EMAIL,
    POND_TEST_USER_A_PASSWORD: 'fixture-validator-placeholder',
    POND_TEST_USER_B_EMAIL: process.env.POND_TEST_USER_B_EMAIL,
    POND_TEST_USER_B_PASSWORD: 'fixture-validator-placeholder',
    POND_TEST_EMPTY_EMAIL: process.env.POND_TEST_EMPTY_EMAIL,
    POND_TEST_EMPTY_PASSWORD: 'fixture-validator-placeholder',
  };
  const validation = spawnSync(process.execPath, ['-e', 'require("./tests/regression/config.cjs").loadRegressionConfig()'], {
    cwd: root,
    env: validatorEnv,
    encoding: 'utf8',
    maxBuffer: 200_000,
  });
  if (validation.error || validation.status !== 0) {
    const exitCode = Number.isInteger(validation.status) ? validation.status : 'spawn-error';
    throw new Error(`Regression suite rejected the generated fixture manifest (validator ${exitCode}); details suppressed.`);
  }
  console.log(`Seeded and suite-validated three disposable accounts and ${postRows.length} ordered posts in isolated Supabase project ${target.projectRef}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
