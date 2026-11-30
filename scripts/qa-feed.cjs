const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { fixtures, uid } = require('./qa-writing.cjs');

const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
const previewUrl = new URL('/?catchup=preview', url).href;
const friend = '22222222-2222-4222-8222-222222222222';
// Cross both local midnight and the repeated hour when Toronto leaves daylight saving time.
const posts = Array.from({ length: 28 }, (_, index) => ({
  id: 'timeline-' + index, user_id: friend, profile_id: friend, profile_display_name: 'Jamie Park',
  content: 'Timeline moment ' + index, image_url: [],
  created_at: new Date(Date.parse('2026-11-02T07:30:00Z') - index * 3600000).toISOString(),
}));

async function check(browser, width, timezoneId) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, locale: 'en-US', timezoneId, serviceWorkers: 'block' });
  try {
    await fixtures(context);
    const offsets = [];
    let failOnce = true;
    await context.route('**/rest/v1/rpc/get_feed_page', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const { p_offset, p_limit } = route.request().postDataJSON();
      offsets.push(p_offset);
      if (p_offset === 10 && failOnce) {
        failOnce = false;
        return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
      }
      return route.fulfill({ json: posts.slice(p_offset, p_offset + p_limit) });
    });
    const page = await context.newPage();
    await page.goto(url);
    const timeline = page.getByTestId('feed-timeline');
    const scrollToEnd = () => timeline.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.getByText('Timeline moment 9', { exact: true }).waitFor();
    assert.deepEqual(offsets, [0]);
    await scrollToEnd();
    await page.getByText('Older posts could not be loaded. Your place is saved.').waitFor();
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.getByText('Timeline moment 19', { exact: true }).waitFor();
    await scrollToEnd();
    await page.getByText('Timeline moment 27', { exact: true }).waitFor();
    await scrollToEnd();
    await page.getByText('That’s the end of these moments. Take your time.').waitFor();
    assert.deepEqual(offsets, [0, 10, 10, 20]);

    const format = new Intl.DateTimeFormat('en-US', { timeZone: timezoneId, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const expected = posts.map(post => format.format(new Date(post.created_at)));
    const timelineDays = await timeline.getByRole('heading').allTextContents();
    assert.deepEqual(timelineDays.filter(day => expected.includes(day)), [...new Set(expected)]);
    for (const [index, post] of posts.entries()) {
      const heading = await page.getByText(post.content, { exact: true }).evaluate(el => {
        const headings = el.closest('[data-testid="feed-timeline"]').querySelectorAll('[role="heading"], h1, h2, h3, h4, h5, h6');
        return Array.from(headings).filter(h => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.textContent;
      });
      assert.equal(heading, expected[index]);
    }
    await page.getByRole('link', { name: 'Catch-up preview', exact: true }).click();
    await page.waitForURL(previewUrl);
    await page.getByRole('button', { name: 'Try catch-up preview', exact: true }).waitFor();
    assert.deepEqual(offsets, [0, 10, 10, 20]);
    console.log('PASS: automatic paging, retry, end of history, and local day groups at ' + width + 'px in ' + timezoneId + '. Offsets ' + JSON.stringify(offsets));
    console.log('PASS: the feed link opens the preview chooser without another ordinary page at ' + width + 'px');
  } finally { await context.close(); }
}


const secondAccount = '33333333-3333-4333-8333-333333333333';
const previewPosts = posts.map((post, index) => ({
  ...post,
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-' + String(posts.length - index).padStart(12, '0'),
  created_at: index === 10 ? posts[9].created_at : post.created_at,
}));
const older = {
  ...previewPosts[27], id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000000', content: 'Older than the checkpoint',
  created_at: '2026-10-31T00:00:00Z',
};
const later = {
  ...previewPosts[0], id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000000', content: 'A later arrival',
  created_at: '2026-11-02T09:30:00Z',
};
const alternate = { ...previewPosts[0], content: 'Only the other account sees this' };
const alternateLater = { ...later, content: 'A new moment for the other account' };

async function checkLeavingPreview(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const isPreviewPage = url => url.endsWith('/rpc/get_catchup_preview_page');
  try {
    await fixtures(context);
    await context.route('**/rest/v1/rpc/get_catchup_preview_page', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      await held;
      return route.fulfill({ json: { through: later.created_at, rows: [later], has_more: false } });
    });
    const page = await context.newPage();
    const button = name => page.getByRole('button', { name, exact: true });
    await page.goto(previewUrl);
    await Promise.all([
      page.waitForRequest(request => request.method() === 'POST' && isPreviewPage(request.url())),
      button('Try catch-up preview').click(),
    ]);
    await button('All posts').click();
    await page.getByText('A quiet moment 0', { exact: true }).waitFor();
    const response = page.waitForResponse(resp => isPreviewPage(resp.url()));
    release();
    await (await response).finished();
    await button('New for you').click();
    await page.getByRole('link', { name: 'Catch-up preview', exact: true }).waitFor({ timeout: 3500 });
    assert.equal(await page.getByText(later.content, { exact: true }).count(), 0);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), 'pond.catchup-preview.v1:' + uid), null);
    console.log(`PASS: leaving a pending preview keeps ordinary New for you and ignores the late page and save at ${width}px`);
  } finally {
    release();
    await context.close();
  }
}

async function checkPreview(browser, width, scenario = 'pause') {
  const context = await browser.newContext({ viewport: { width, height: 850 }, locale: 'en-US', timezoneId: 'America/Toronto', serviceWorkers: 'block' });
  const checkpoints = new Map([[uid, older.created_at]]);
  const calls = [], ordinaryOffsets = [], marks = [], reached = new Set();
  let available = [...previewPosts, older], otherPosts = [alternate], failNext = false;
  try {
    await fixtures(context, checkpoints);
    await context.route('**/rest/v1/rpc/sync_catchup', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const { p_user_id, p_through } = route.request().postDataJSON();
      if (p_through) marks.push({ account: p_user_id, through: p_through });
      return route.fallback();
    });
    await context.route('**/rest/v1/rpc/mark_catchup_preview', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const { p_account_id, p_through, p_offered_ids } = route.request().postDataJSON();
      assert.equal(p_account_id, requestAccount(route.request()));
      const accountPosts = p_account_id === uid ? available : otherPosts;
      const checkpoint = checkpoints.get(p_account_id);
      const hasUnoffered = accountPosts.some(post => (!checkpoint || Date.parse(post.created_at) > Date.parse(checkpoint)) &&
        Date.parse(post.created_at) <= Date.parse(p_through) && !p_offered_ids.includes(post.id));
      if (hasUnoffered) return route.fulfill({ json: null });
      marks.push({ account: p_account_id, through: p_through });
      checkpoints.set(p_account_id, p_through);
      return route.fulfill({ json: p_through });
    });
    await context.route('**/rest/v1/rpc/get_feed_page', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const { p_offset, p_limit } = route.request().postDataJSON();
      ordinaryOffsets.push(p_offset);
      const accountPosts = requestAccount(route.request()) === uid ? available : otherPosts;
      return route.fulfill({ json: accountPosts.slice(p_offset, p_offset + p_limit) });
    });
    function requestAccount(request) {
      return request.headers().authorization === 'Bearer fixture-alt' ? secondAccount : uid;
    }
    await context.route('**/rest/v1/rpc/get_catchup_preview_page', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const args = route.request().postDataJSON();
      calls.push(args);
      const authAccount = requestAccount(route.request());
      assert.equal(args.p_account_id, authAccount);
      if (failNext) {
        failNext = false;
        return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
      }
      const candidates = (authAccount === uid ? available : otherPosts)
        .filter(post => !args.p_after || Date.parse(post.created_at) > Date.parse(args.p_after));
      const through = args.p_through || candidates[0]?.created_at || null;
      const rows = candidates.filter(post => {
        const time = Date.parse(post.created_at);
        if (time > Date.parse(through)) return false;
        if (!args.p_cursor_id) return true;
        const delta = time - Date.parse(args.p_cursor_at);
        return delta < 0 || (delta === 0 && (post.id < args.p_cursor_id || (args.p_include_cursor && post.id === args.p_cursor_id)));
      });
      return route.fulfill({ json: { through, rows: rows.slice(0, 10), has_more: rows.length > 10 } });
    });

    const page = await context.newPage();
    const timeline = page.getByTestId('feed-timeline');
    const button = name => page.getByRole('button', { name, exact: true });
    const text = name => page.getByText(name, { exact: true });
    const scrollToEnd = () => timeline.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const read = async (first, last) => {
      for (let index = first; index <= last; index++) {
        await text(previewPosts[index].content).waitFor();
        reached.add(index);
      }
    };
    async function switchAccount(to) {
      await page.evaluate(({ to, uid, secondAccount }) => {
        const key = 'sb-pond-preview-auth-token';
        const session = JSON.parse(localStorage.getItem(key));
        session.user.id = to === 'other' ? secondAccount : uid;
        session.access_token = to === 'other' ? 'fixture-alt' : 'fixture';
        localStorage.setItem(key, JSON.stringify(session));
      }, { to, uid, secondAccount });
      await page.reload();
    }

    function assertFeedPageCount(phase, expected) {
      const total = ordinaryOffsets.length + calls.length;
      console.log(`${width}px ${phase}: ${JSON.stringify({ ordinaryOffsets, previewPages: calls.length, total })}`);
      assert.equal(total, expected, phase);
    }

    await page.goto(previewUrl);
    await button('Try catch-up preview').waitFor();
    assertFeedPageCount('at preview entry', 0);
    await button('Try catch-up preview').click();
    await read(0, 9);
    await scrollToEnd();
    await button('Read the next 10').waitFor();
    assert.equal(await text(previewPosts[10].content).count(), 0);
    assert.equal(await button('Mark caught up').count(), 0);
    assert.equal(calls.length, 1);
    if (scenario === 'next') {
      assertFeedPageCount('before reading the next 10', 1);
      const [response] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/rpc/get_catchup_preview_page')),
        button('Read the next 10').click(),
      ]);
      assert.equal(response.status(), 200);
      await read(10, 19);
      await button('Read the next 10').waitFor();
      assert.equal(await text(previewPosts[20].content).count(), 0);
      assertFeedPageCount('after reading the next 10', 2);
      await button('Pause here').click();
      await button('Back to feed').click();
      await page.getByRole('link', { name: 'Catch-up preview', exact: true }).waitFor();
      await text(previewPosts[9].content).waitFor();
      assert.deepEqual(ordinaryOffsets, [0]);
      assert.equal(calls.length, 2);
      assert.deepEqual(marks, []);
      console.log('PASS: Back to feed starts ordinary paging at ' + width + 'px');
      return;
    }
    if (process.env.POND_QA_FEED_SCREENSHOTS) {
      await page.screenshot({ path: path.join(process.env.POND_QA_FEED_SCREENSHOTS, 'preview-' + width + '.png') });
    }
    await button('Pause here').click();
    await button('Resume where you stopped').waitFor();
    await scrollToEnd();
    assertFeedPageCount('through first pause', 1);
    assert.deepEqual(marks, []);
    assert.equal(checkpoints.get(uid), older.created_at);

    available = [later, ...available];
    const visibleBeforeResume = { ...previewPosts[9], id: 'cccccccc-cccc-4ccc-8ccc-000000000000', content: 'Newly visible at the resume timestamp' };
    const visibleAfterResume = { ...previewPosts[5], id: 'dddddddd-dddd-4ddd-8ddd-000000000000', content: 'Newly visible after the final page' };
    if (scenario === 'review') available.splice(10, 0, visibleBeforeResume);
    await page.reload();
    await button('Resume where you stopped').click();
    await read(9, 18);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].p_through, previewPosts[0].created_at);
    assert.equal(calls[1].p_cursor_id, previewPosts[9].id);
    assert.equal(previewPosts[9].created_at, previewPosts[10].created_at);
    assert.equal(await text(previewPosts[8].content).count(), 0);
    assert.equal(await text(later.content).count(), 0);

    if (scenario === 'review') {
      await button('Read the next 10').click();
      await read(19, 27);
      available.splice(6, 0, visibleAfterResume);
      await button('Mark caught up').click();
      await button('Review unread moments').waitFor();
      assert.equal(await button('Mark caught up').count(), 0);
      assert.equal(await text(visibleBeforeResume.content).count(), 0);
      assert.equal(await text(visibleAfterResume.content).count(), 0);
      assert.equal(checkpoints.get(uid), older.created_at);
      assert.deepEqual(marks, []);
      await button('Review unread moments').click();
      await text(visibleAfterResume.content).waitFor();
      assert.equal(calls.at(-1).p_through, previewPosts[0].created_at);
      assert.equal(calls.at(-1).p_cursor_id, null);
      await button('Read the next 10').click();
      await text(visibleBeforeResume.content).waitFor();
      await button('Read the next 10').click();
      await read(27, 27);
      assert.equal(await text(later.content).count(), 0);
      await button('Mark caught up').click();
      await button('Try catch-up preview').waitFor();
      assert.deepEqual(marks, [{ account: uid, through: previewPosts[0].created_at }]);
      assert.equal(checkpoints.get(uid), previewPosts[0].created_at);
      console.log(`PASS: marking at ${width}px waits for review of moments that became visible before and after resume`);
      return;
    }

    failNext = true;
    await button('Read the next 10').click();
    await text('Moments couldn’t load. Your place is saved.').waitFor();
    assert.equal(calls.length, 3);
    assert.equal(calls[2].p_cursor_id, previewPosts[18].id);
    await text(previewPosts[18].content).waitFor();
    assert.equal(await button('Mark caught up').count(), 0);
    await button('Try again').click();
    await read(19, 27);
    await button('Mark caught up').waitFor();
    assert.equal(calls.length, 4);
    assert.deepEqual(calls[2], calls[3]);
    assert.deepEqual(marks, []);

    await switchAccount('other');
    await button('Try catch-up preview').waitFor();
    assert.equal(await button('Resume where you stopped').count(), 0);
    await button('Try catch-up preview').click();
    await text(alternate.content).waitFor();
    assert.equal(calls.length, 5);
    assert.equal(calls.at(-1).p_after, null);
    assert.equal(await text(previewPosts[0].content).count(), 0);
    await button('Pause here').click();
    otherPosts = [alternateLater, ...otherPosts];
    await button('See new moments').click();
    await text(alternateLater.content).waitFor();
    assert.equal(calls.length, 6);
    assert.equal(calls.at(-1).p_through, null);
    assert.deepEqual(marks, []);

    available = available.filter(post => post.id !== previewPosts[19].id);
    await switchAccount('original');
    await button('Resume where you stopped').click();
    await text('Your saved moment is unavailable. Here’s the next older moment.').waitFor();
    await read(20, 27);
    assert.equal(calls.length, 7);
    assert.equal(calls.at(-1).p_cursor_id, previewPosts[19].id);
    assert.equal(await text(previewPosts[19].content).count(), 0);
    assert.equal(await text(later.content).count(), 0);
    assert.equal(await text(older.content).count(), 0);
    assert.equal(await button('Read the next 10').count(), 0);
    assert.equal(reached.size, 28);
    assert.deepEqual(marks, []);

    await button('Mark caught up').click();
    await button('Try catch-up preview').waitFor();
    assert.deepEqual(marks, [{ account: uid, through: previewPosts[0].created_at }]);
    assert.equal(checkpoints.get(uid), previewPosts[0].created_at);
    assert.equal(checkpoints.has(secondAccount), false);
    await button('Try catch-up preview').click();
    await text(later.content).waitFor();
    assert.equal(calls.length, 8);
    assert.equal(await text(previewPosts[0].content).count(), 0);
    assert.deepEqual(ordinaryOffsets, []);
    await button('All posts').click();
    await text(previewPosts[0].content).waitFor();
    await scrollToEnd();
    await text(previewPosts[18].content).waitFor();
    await scrollToEnd();
    await text(older.content).waitFor();
    assert.equal(calls.length, 8);
    assert.deepEqual(ordinaryOffsets, [0, 10, 20]);
    console.log('PASS: reload, stable cursor retry, tied timestamps, account isolation, older fallback, 28 moments reachable, snapshot mark, later arrivals and All posts at ' + width + 'px');
    console.log('Preview page calls: 1 start, 1 resume, 1 failed next and 1 retry, 2 in the other account, 1 fallback resume, 1 new snapshot');
  } finally {
    await context.close();
  }
}

(async () => {
  const previewWidth = process.argv[2] && Number(process.argv[2].replace(/^--preview=/, ''));
  if (process.argv[2]) assert.ok([390, 1280].includes(previewWidth), 'Use --preview=390 or --preview=1280');
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    if (previewWidth) {
      await checkLeavingPreview(browser, previewWidth);
      await checkPreview(browser, previewWidth);
      await checkPreview(browser, previewWidth, 'next');
      await checkPreview(browser, previewWidth, 'review');
    } else {
      await check(browser, 1280, 'America/Toronto');
      await check(browser, 390, 'Asia/Tokyo');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
