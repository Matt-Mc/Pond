const { test, expect, config } = require('./fixtures.cjs');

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

async function deleteOwnedRows(token, table, filters) {
  const query = new URLSearchParams({ ...filters, select: 'id' });
  const response = await fetch(`${config.supabaseUrl}/rest/v1/${table}?${query}`, {
    method: 'DELETE',
    headers: { apikey: config.anonKey, authorization: `Bearer ${token}`, prefer: 'return=minimal' },
  });
  if (![200, 204].includes(response.status)) throw new Error('An isolated test row could not be cleaned up.');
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
  await expect(page.getByText(friend.displayName, { exact: true })).toBeVisible();
  await page.getByText(friend.displayName, { exact: true }).first().click();
  await expect(page.getByTestId('mini-profile')).toBeVisible();
  await expect(page.getByTestId('mini-profile').getByText(friend.displayName, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View full profile', exact: true }).click();
  await expect(page.getByText('Friends ✓', { exact: true })).toBeVisible();
  await expect(page.getByText(friend.email, { exact: true })).toHaveCount(0);
  await expect(page.getByText(config.fixtures.posts.userB.content, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Back to Feed', exact: true }).click();
  backendGuard.addCleanup('reaction', () => deleteOwnedRows(userAToken, 'post_reactions', {
    post_id: `eq.${config.fixtures.posts.userB.id}`,
    user_id: `eq.${config.accounts.userA.id}`,
  }));
  const post = page.getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await post.getByRole('button', { name: 'Add a reaction', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search emoji', exact: true }).fill('red heart');
  await page.getByRole('button', { name: 'red heart', exact: true }).click();
  const heart = post.getByRole('button', { name: /❤️, 1 reactions/ });
  await expect(heart).toBeVisible();
  await page.reload();
  const persistedHeart = page.getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]')
    .getByRole('button', { name: /❤️, 1 reactions/ });
  await expect(persistedHeart).toBeVisible();
  await persistedHeart.click();

  const note = `Regression comment ${Date.now()}`;
  backendGuard.addCleanup('comment', async () => {
    const query = new URLSearchParams({
      select: 'id', post_id: `eq.${config.fixtures.posts.userB.id}`,
      user_id: `eq.${config.accounts.userA.id}`, content: `eq.${note}`,
    });
    const response = await fetch(`${config.supabaseUrl}/rest/v1/post_comments?${query}`, {
      method: 'DELETE',
      headers: { apikey: config.anonKey, authorization: `Bearer ${userAToken}`, prefer: 'return=minimal' },
    });
    if (![200, 204].includes(response.status)) throw new Error('An isolated test comment could not be cleaned up.');
  });
  const commentPost = page.getByText(config.fixtures.posts.userB.content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await commentPost.getByPlaceholder('Add a comment...', { exact: true }).fill(note);
  await commentPost.getByPlaceholder('Add a comment...', { exact: true }).press('Enter');
  await expect(commentPost.getByText(note, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('feed-timeline').getByText(note, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await signIn(page, config.accounts.userB, backendGuard);
  await expect(page.getByTestId('feed-timeline').getByText(note, { exact: true })).toBeVisible();
});

test('anonymous and ordinary users cannot read, update, or delete another account post through REST', async () => {
  const accountA = config.accounts.userA;
  const accountB = config.accounts.userB;
  const tokenA = await accessToken(accountA);
  const tokenB = await accessToken(accountB);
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
    for (const token of [null, tokenB]) {
      const commonHeaders = { apikey: config.anonKey, ...(token ? { authorization: `Bearer ${token}` } : {}) };
      const filter = `id=eq.${encodeURIComponent(postId)}`;
      await expectNoRows(await fetch(`${config.supabaseUrl}/rest/v1/posts?${filter}&select=id,content`, { headers: commonHeaders }));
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
    await deleteOwnedRows(tokenA, 'posts', { id: `eq.${postId}`, user_id: `eq.${accountA.id}` });
  }
});
