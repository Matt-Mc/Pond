const { test, expect, config } = require('./fixtures.cjs');
const { captureEvidence } = require('./evidence.cjs');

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

async function assertNoHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document, `horizontal overflow at ${dimensions.viewport}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
}

test('real auth persists across reload, logs out, and keeps retired catch-up controls absent', async ({ page, backendGuard }, testInfo) => {
  const account = config.accounts.userA;
  await page.clock.install();
  await signIn(page, account, backendGuard);
  await expect(page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userB.content, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New for you', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'All posts', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Catch-up preview', exact: true })).toHaveCount(0);
  await expect(page.getByText('Around the pond', { exact: true })).toHaveCount(0);
  await assertNoHorizontalOverflow(page);
  await page.clock.fastForward(60_001);
  await page.getByRole('button', { name: 'Check for New Posts', exact: true }).click();
  await expect(page.getByText('No new posts yet!', { exact: true })).toBeVisible();
  await captureEvidence(page, `feed-${testInfo.project.name}.png`, testInfo.project.name);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Start a post', exact: true })).toBeVisible();
  await expect(page.getByText(config.fixtures.posts.userB.content, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start a post', exact: true })).toHaveCount(0);
});

test('empty account sees the real empty state without a fabricated feed item', async ({ page, backendGuard }, testInfo) => {
  await signIn(page, config.accounts.empty, backendGuard);
  await expect(page.getByText('The pond is quiet.', { exact: true })).toBeVisible();
  await expect(page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userA.content, { exact: true })).toHaveCount(0);
  await assertNoHorizontalOverflow(page);
  await captureEvidence(page, `empty-${testInfo.project.name}.png`, testInfo.project.name);
});

test('the seeded friend post is visible in both directions after independent account sign-ins', async ({ page, backendGuard }) => {
  await signIn(page, config.accounts.userB, backendGuard);
  await expect(page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userA.content, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await signIn(page, config.accounts.userA, backendGuard);
  await expect(page.getByTestId('feed-timeline').getByText(config.fixtures.posts.userB.content, { exact: true })).toBeVisible();
});

test('feed displays newest first, loads older rows while scrolling, and reloads the current feed', async ({ page, backendGuard }) => {
  const expected = config.fixtures.feed.userA;
  const offsets = [];
  let failOlderPageOnce = true;
  await page.route('**/rest/v1/rpc/get_feed_page', async route => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();
    const { p_offset } = request.postDataJSON();
    offsets.push(p_offset);
    if (p_offset === 10 && failOlderPageOnce) {
      failOlderPageOnce = false;
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'controlled paging failure' }) });
    }
    return route.fallback();
  });
  await signIn(page, config.accounts.userA, backendGuard);
  const timeline = page.getByTestId('feed-timeline');
  for (const post of expected.slice(0, 10)) {
    await expect(timeline.getByText(post.content, { exact: true })).toBeVisible();
  }
  const topPositions = await Promise.all(expected.slice(0, 10).map(post =>
    timeline.getByText(post.content, { exact: true }).first().evaluate(element => element.getBoundingClientRect().top)));
  expect(topPositions).toEqual([...topPositions].sort((a, b) => a - b));
  const composer = await page.getByTestId('writing-space').boundingBox();
  const firstCard = timeline.getByText(expected[0].content, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"bg-pond-surface")][1]');
  const firstCardBox = await firstCard.boundingBox();
  expect(firstCardBox.y - (composer.y + composer.height), 'unexpected blank gap after the composer').toBeLessThan(180);

  await timeline.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.getByText('Older posts could not be loaded. Your place is saved.', { exact: true })).toBeVisible();
  await expect(timeline.getByText(expected[10].content, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(timeline.getByText(expected[10].content, { exact: true })).toBeVisible();
  expect(offsets).toEqual([0, 10, 10]);
  await page.reload();
  await expect(page.getByTestId('feed-timeline').getByText(expected[0].content, { exact: true })).toBeVisible();
});
