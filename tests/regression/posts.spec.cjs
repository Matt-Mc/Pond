const { test, expect, config } = require('./fixtures.cjs');
const { deleteOwnedRows } = require('./rest-helpers.cjs');
const fs = require('node:fs');
const path = require('node:path');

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

test('failed retry creates one persisted image post, supports edit/delete, and text-only posts persist', async ({ page, backendGuard }, testInfo) => {
  // Each account has four seeded posts for the current local day and a five-post daily limit.
  // Use a different account per viewport so the UI publication is repeatable in both projects.
  const account = testInfo.project.name === 'mobile-chromium' ? config.accounts.userB : config.accounts.userA;
  await signIn(page, account, backendGuard);
  const initialText = `Regression moment ${Date.now()}`;
  const editedText = `${initialText} edited`;
  let failOnce = true;
  let insertAttempts = 0;
  let publishResponse;
  await page.route('**/rest/v1/posts**', async route => {
    const request = route.request();
    if (request.method() !== 'POST' || !request.postData()?.includes(initialText)) return route.fallback();
    insertAttempts += 1;
    if (failOnce) {
      failOnce = false;
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'controlled regression failure' }) });
    }
    return route.fallback();
  });

  await page.getByRole('button', { name: 'Start a post', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Your post', exact: true });
  await editor.fill(initialText);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photos', exact: true }).click();
  await (await chooser).setFiles(path.resolve('scripts/fixtures/quivira-sunset.jpg'));
  await expect(page.getByTestId('writing-space').locator('img').first()).toBeVisible();

  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('Your post could not be shared. Your writing is still here; try again when you’re ready.', { exact: true })).toBeVisible();
  await expect(editor).toContainText(initialText);

  const published = page.waitForResponse(response => response.request().method() === 'POST' &&
    response.url().includes('/rest/v1/posts') && response.request().postData()?.includes(initialText));
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  publishResponse = await published;
  expect(publishResponse.ok(), `post insert returned ${publishResponse.status()}`).toBeTruthy();
  await expect(page.getByText('Your moment is in the pond.', { exact: true })).toBeVisible();

  const created = await publishResponse.json();
  const postId = created.id;
  expect(postId).toBeTruthy();
  const token = await accessToken(account);
  backendGuard.addCleanup('image post', () => deleteOwnedRows(config, token, 'posts', { id: `eq.${postId}`, user_id: `eq.${account.id}` }));
  expect(insertAttempts).toBe(2);
  const duplicates = new URLSearchParams({ select: 'id', user_id: `eq.${account.id}`, content: `eq.${initialText}` });
  const duplicateResponse = await fetch(`${config.supabaseUrl}/rest/v1/posts?${duplicates}`, {
    headers: { apikey: config.anonKey, authorization: `Bearer ${token}` },
  });
  expect(duplicateResponse.ok).toBeTruthy();
  expect(await duplicateResponse.json()).toHaveLength(1);
  const persistedResponse = await fetch(`${config.supabaseUrl}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}&select=id,user_id,content,image_url`, {
    headers: { apikey: config.anonKey, authorization: `Bearer ${token}` },
  });
  expect(persistedResponse.ok).toBeTruthy();
  const persisted = await persistedResponse.json();
  expect(persisted).toHaveLength(1);
  expect(persisted[0].user_id).toBe(account.id);
  expect(persisted[0].content).toBe(initialText);
  expect(Array.isArray(persisted[0].image_url)).toBeTruthy();
  expect(persisted[0].image_url.length).toBe(1);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Start a post', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'My profile', exact: true }).click();
  await expect(page.getByTestId('mini-profile')).toBeVisible();
  await page.getByRole('button', { name: 'View full profile', exact: true }).click();
  const profilePost = page.getByText(initialText, { exact: true }).locator('visible=true');
  await expect(profilePost).toBeVisible();
  const card = profilePost.locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await expect(card.locator('img')).toHaveCount(1);
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByPlaceholder('Post content...', { exact: true }).fill(editedText);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  const editedPost = page.getByText(editedText, { exact: true }).locator('visible=true');
  await expect(editedPost).toBeVisible();

  page.once('dialog', dialog => dialog.accept());
  const editedCard = editedPost.locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  await expect(editedCard.locator('img')).toHaveCount(1);
  await editedCard.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(editedPost).toHaveCount(0);

  const afterDeleteResponse = await fetch(`${config.supabaseUrl}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}&select=id`, {
    headers: { apikey: config.anonKey, authorization: `Bearer ${token}` },
  });
  expect(afterDeleteResponse.ok).toBeTruthy();
  expect(await afterDeleteResponse.json()).toEqual([]);

  await page.getByRole('button', { name: 'Back to Feed', exact: true }).click();
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  const emptyAccount = config.accounts.empty;
  await signIn(page, emptyAccount, backendGuard);
  await expect(page.getByText('The pond is quiet.', { exact: true })).toBeVisible();

  const textOnly = `Regression text-only ${Date.now()}`;
  await page.getByRole('button', { name: 'Start a post', exact: true }).click();
  const textEditor = page.getByRole('textbox', { name: 'Your post', exact: true });
  await textEditor.fill(textOnly);
  const textOnlyResponse = page.waitForResponse(response => response.request().method() === 'POST' &&
    response.url().includes('/rest/v1/posts') && response.request().postData()?.includes(textOnly));
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  const textPostResponse = await textOnlyResponse;
  expect(textPostResponse.ok()).toBeTruthy();
  const textPost = await textPostResponse.json();
  expect(textPost.content).toBe(textOnly);
  const emptyToken = await accessToken(emptyAccount);
  backendGuard.addCleanup('text-only post', () => deleteOwnedRows(config, emptyToken, 'posts', { id: `eq.${textPost.id}`, user_id: `eq.${emptyAccount.id}` }));
  await page.reload();
  await expect(page.getByTestId('feed-timeline').getByText(textOnly, { exact: true })).toBeVisible();
  const storedTextPost = await fetch(`${config.supabaseUrl}/rest/v1/posts?id=eq.${encodeURIComponent(textPost.id)}&select=id,user_id,content,image_url`, {
    headers: { apikey: config.anonKey, authorization: `Bearer ${emptyToken}` },
  });
  expect(storedTextPost.ok).toBeTruthy();
  expect(await storedTextPost.json()).toEqual([{ id: textPost.id, user_id: emptyAccount.id, content: textOnly, image_url: null }]);

  await page.getByRole('button', { name: 'My profile', exact: true }).click();
  await expect(page.getByTestId('mini-profile')).toBeVisible();
  await page.getByRole('button', { name: 'View full profile', exact: true }).click();
  const profileTextPost = page.getByText(textOnly, { exact: true }).locator('visible=true');
  await expect(profileTextPost).toBeVisible();
  const textCard = profileTextPost.locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  page.once('dialog', dialog => dialog.accept());
  await textCard.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(profileTextPost).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to Feed', exact: true }).click();
  await expect(page.getByText('The pond is quiet.', { exact: true })).toBeVisible();
});
