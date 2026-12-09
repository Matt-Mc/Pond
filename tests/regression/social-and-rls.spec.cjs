const { test, expect, config } = require('./fixtures.cjs');
const { deleteOwnedRows } = require('./rest-helpers.cjs');

async function accessToken(account) {
  const response = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: config.anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email: account.email, password: account.password }),
  });
  expect(response.ok, `auth endpoint returned ${response.status}`).toBeTruthy();
  const session = await response.json();
  expect(session.user.id).toBe(account.id);
  return session.access_token;
}

async function expectNoRows(response) {
  expect([200, 204, 206, 401, 403]).toContain(response.status);
  if ([401, 403, 204].includes(response.status)) return;
  expect(await response.json()).toEqual([]);
}

async function signIn(page, account, backendGuard) {
  await page.goto('/login');
  backendGuard.assertAppOrigin(page.url());
  backendGuard.assertSafe();
  await page.getByLabel('Email', { exact: true }).fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Log in with email', exact: true }).click();
  await page.locator('input[type="email"],input[type="password"]').evaluateAll(inputs => inputs.forEach(input => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  await backendGuard.waitForVisible(page.getByRole('button', { name: 'Start a post', exact: true }));
}

test('search opens the seeded friend profile and honors hidden email privacy', async ({ page, backendGuard }) => {
  const friend = config.fixtures.accounts.userB;
  await signIn(page, config.accounts.userA, backendGuard);
  const userAToken = await accessToken(config.accounts.userA);
  const search = page.getByRole('textbox', { name: 'Search users', exact: true });
  await search.fill(friend.displayName);
  const dropdownResult = page.locator('.pond-header-control-on-surface').getByText(friend.displayName, { exact: true }).first();
  await expect(dropdownResult).toBeVisible();
  await dropdownResult.click();
  await expect(page.getByTestId('mini-profile')).toBeVisible();
  await expect(page.getByTestId('mini-profile').getByText(friend.displayName, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View full profile', exact: true }).click();
  await expect(page.getByText('Friends ✓', { exact: true })).toBeVisible();
  await expect(page.getByText(friend.email, { exact: true })).toHaveCount(0);
  await expect(page.getByText(config.fixtures.posts.userB.content, { exact: true }).locator('visible=true')).toBeVisible();

  await page.getByRole('button', { name: 'Back to Feed', exact: true }).click();
  backendGuard.addCleanup('reaction', () => deleteOwnedRows(config, userAToken, 'post_reactions', {
    post_id: `eq.${config.fixtures.posts.userB.id}`,
    user_id: `eq.${config.accounts.userA.id}`,
  }));
  const post = page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await post.getByRole('button', { name: 'Add a reaction', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search emoji', exact: true }).fill('red heart');
  await page.getByRole('button', { name: 'red heart', exact: true }).click();
  const heart = post.getByRole('button', { name: /❤️, 1 reactions/ });
  await expect(heart).toBeVisible();
  await page.reload();
  const persistedHeart = page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]')
    .getByRole('button', { name: /❤️, 1 reactions/ });
  await expect(persistedHeart).toBeVisible();
  await persistedHeart.click();

  const note = `Regression comment ${Date.now()}`;
  backendGuard.addCleanup('comment', () => deleteOwnedRows(config, userAToken, 'post_comments', {
    post_id: `eq.${config.fixtures.posts.userB.id}`,
    user_id: `eq.${config.accounts.userA.id}`,
    content: `eq.${note}`,
  }));
  const commentPost = page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await commentPost.getByPlaceholder('Add a comment...', { exact: true }).fill(note);
  await commentPost.getByPlaceholder('Add a comment...', { exact: true }).press('Enter');
  await expect(commentPost.getByText(note, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('feed-timeline').getByText(note, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await signIn(page, config.accounts.userB, backendGuard);
  await expect(page.getByTestId('feed-timeline').getByText(note, { exact: true })).toBeVisible();
});

test('anonymous and ordinary users cannot read, update, or delete another account post through REST', async () => {
  const accountA = config.accounts.userA;
  const accountB = config.accounts.userB;
  const accountEmpty = config.accounts.empty;
  const tokenA = await accessToken(accountA);
  const tokenB = await accessToken(accountB);
  const tokenEmpty = await accessToken(accountEmpty);
  const content = `RLS guard fixture ${Date.now()}`;
  const createResponse = await fetch(`${config.supabaseUrl}/rest/v1/posts?select=id`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      authorization: `Bearer ${tokenA}`,
      'content-type': 'application/json',
      prefer: 'return=representation',
    },
    body: JSON.stringify({ user_id: accountA.id, content }),
  });
  expect(createResponse.status).toBe(201);
  const createdRows = await createResponse.json();
  expect(createdRows).toHaveLength(1);
  const postId = createdRows[0].id;

  try {
    const filter = `id=eq.${encodeURIComponent(postId)}`;
    for (const token of [null, tokenEmpty]) {
      const commonHeaders = { apikey: config.anonKey, ...(token ? { authorization: `Bearer ${token}` } : {}) };
      await expectNoRows(await fetch(`${config.supabaseUrl}/rest/v1/posts?${filter}&select=id,content`, { headers: commonHeaders }));
    }
    for (const token of [null, tokenEmpty, tokenB]) {
      const commonHeaders = { apikey: config.anonKey, ...(token ? { authorization: `Bearer ${token}` } : {}) };
      await expectNoRows(await fetch(`${config.supabaseUrl}/rest/v1/posts?${filter}&select=id`, {
        method: 'PATCH',
        headers: { ...commonHeaders, 'content-type': 'application/json', prefer: 'return=representation' },
        body: JSON.stringify({ content }),
      }));
      await expectNoRows(await fetch(`${config.supabaseUrl}/rest/v1/posts?${filter}&select=id`, {
        method: 'DELETE',
        headers: { ...commonHeaders, prefer: 'return=representation' },
      }));
    }

    const ownerRead = await fetch(`${config.supabaseUrl}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}&select=id,content`, {
      headers: { apikey: config.anonKey, authorization: `Bearer ${tokenA}` },
    });
    expect(ownerRead.ok).toBeTruthy();
    expect(await ownerRead.json()).toEqual([{ id: postId, content }]);
  } finally {
    await deleteOwnedRows(config, tokenA, 'posts', { id: `eq.${postId}`, user_id: `eq.${accountA.id}` });
  }
});
