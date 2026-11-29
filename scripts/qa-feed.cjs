const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures } = require('./qa-writing.cjs');

const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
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
    console.log('PASS: automatic paging, retry, end of history, and local day groups at ' + width + 'px in ' + timezoneId);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    await check(browser, 1280, 'America/Toronto');
    await check(browser, 390, 'Asia/Tokyo');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
