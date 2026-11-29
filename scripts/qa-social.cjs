const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { fixtures, uid } = require('./qa-writing.cjs');
const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
    await fixtures(context);
    let failComments = true, failWrite = true, failReactions = true, fullReads = 0;
    const comments = Array.from({ length: 6 }, (_, i) => ({ post_id: 'post-0', id: 'comment-' + i, user_id: uid,
      content: 'Thread comment ' + i, created_at: new Date(Date.now() - (6 - i) * 10000).toISOString() }));
    await context.route('https://pond-preview.supabase.co/**', async route => {
      const request = route.request(), u = new URL(request.url()), name = u.pathname.split('/').pop();
      let data, status = 200, headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
      if (request.method() === 'OPTIONS') return route.fallback();
      if (name === 'get_post_reaction_summaries') data = [{ post_id: 'post-0', emoji: '👍', count: 2, user_has_reacted: true, recent_user_names: ['Alex', 'Jamie'] }];
      else if (name === 'get_post_comments_batch') data = comments.slice(-3).map(row => ({ ...row, user_display_name: 'Alex', comment_count: comments.length }));
      else if (name === 'post_reactions' && request.method() === 'GET') {
        if (failReactions) { status = 503; data = { message: 'Fixture unavailable' }; }
        else { data = [{ user_id: uid }, { user_id: 'reactor-2' }]; headers['content-range'] = '0-1/2'; }
      } else if (name === 'profiles' && u.searchParams.has('id') && u.searchParams.get('id').startsWith('in.')) {
        data = [{ id: uid, display_name: 'Alex Reactor' }, { id: 'reactor-2', display_name: 'Jamie Reactor' }];
      } else if (name === 'post_comments' && request.method() === 'POST') {
        if (failWrite) { status = 503; data = { message: 'Fixture unavailable' }; }
        else { data = { id: 'comment-new', post_id: 'post-0', user_id: uid, content: request.postDataJSON().content, created_at: new Date().toISOString() }; comments.push(data); }
      } else if (name === 'post_comments' && request.method() === 'GET') {
        fullReads++;
        if (failComments) { status = 503; data = { message: 'Fixture unavailable' }; }
        else data = comments;
      } else return route.fallback();
      await route.fulfill({ status, headers, body: JSON.stringify(data) });
    });
    const page = await context.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.getByRole('button', { name: 'Add a reaction', exact: true }).first().waitFor({ timeout: 90000 });
    fs.mkdirSync('.expo/qa-social', { recursive: true });
    const touch = await context.newCDPSession(page);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const isPhone = width === 390;
      await touch.send('Emulation.setTouchEmulationEnabled', { enabled: isPhone });
      await page.getByRole('button', { name: 'Add a reaction', exact: true }).first().click();
      const quick = page.getByRole('region', { name: 'Quick picks', exact: true });
      assert.equal(await quick.getByRole('button', { name: 'thumbs up', exact: true }).getAttribute('aria-pressed'), 'true');
      await page.screenshot({ path: '.expo/qa-social/picker-' + width + '.png' });
      const choices = page.getByLabel('Emoji choices', { exact: true });
      if (isPhone) {
        assert.equal(await page.getByRole('textbox', { name: 'Search emoji' }).evaluate(el => el === document.activeElement), false);
        const box = await choices.boundingBox();
        const x = Math.round(box.x + box.width / 2), start = Math.round(box.y + box.height - 20);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
        for (const distance of [45, 90, 135, 180, 225]) {
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: start - distance }] });
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await choices.hover();
        await page.mouse.wheel(0, 640);
      }
      await page.waitForFunction(() => document.querySelector('[aria-label="Emoji choices"]').scrollTop > 100);
      const food = choices.getByRole('region', { name: 'Food & drink' });
      await food.getByRole('button').first().scrollIntoViewIfNeeded();
      assert.ok(await choices.evaluate(el => el.scrollTop > el.clientHeight));
      const search = page.getByRole('textbox', { name: 'Search emoji' });
      assert.equal(await search.isVisible(), true);
      const first = choices.getByRole('button').first(); await first.focus(); await first.press('ArrowRight');
      assert.equal(await choices.getByRole('button').nth(1).evaluate(el => el === document.activeElement), true);
      await page.getByRole('textbox', { name: 'Search emoji' }).fill('thumbs up');
      assert.equal(await page.getByRole('button', { name: 'thumbs up', exact: true }).getAttribute('aria-pressed'), 'true');
      await page.getByRole('combobox', { name: 'Emoji skin tone' }).selectOption('🏽');
      assert.equal(await page.getByRole('button', { name: 'thumbs up', exact: true }).innerText(), '👍🏽');
      await page.getByRole('combobox', { name: 'Emoji skin tone' }).selectOption('');
      const box = await page.getByRole('dialog').boundingBox();
      assert.ok(box.width <= 480 && box.x >= 0 && box.x + box.width <= width);
      await page.getByRole('button', { name: 'Close emoji picker' }).click();
    }
    await page.getByRole('button', { name: 'Add a reaction', exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Search emoji' }).fill('seedling');
    await page.getByRole('textbox', { name: 'Search emoji' }).press('Enter');
    await page.getByRole('button', { name: 'Add a reaction', exact: true }).first().click();
    assert.equal(await page.getByLabel('Emoji choices', { exact: true }).getByRole('button').first().getAttribute('aria-label'), 'seedling');
    await page.getByRole('region', { name: 'Recently used' }).getByRole('button', { name: 'seedling', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Close emoji picker' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'View people who reacted with 👍' }).click();
    await page.getByText('Reactions couldn’t be loaded. Please try again.', { exact: true }).waitFor();
    assert.equal(await page.getByText('👍 2 reactions', { exact: true }).count(), 1);
    failReactions = false;
    await page.getByRole('button', { name: 'Retry loading reactions' }).click();
    await page.getByText('Jamie Reactor', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    const input = page.getByPlaceholder('Add a comment...').first();
    await input.fill('New comment preserved on failure'); await input.press('Enter');
    await page.getByText('Your comment could not be posted. Your text is still here; please try again.').waitFor();
    assert.equal(await input.inputValue(), 'New comment preserved on failure');
    failWrite = false; await input.press('Enter');
    await page.getByText('New comment preserved on failure', { exact: true }).waitFor();
    assert.equal(fullReads, 0);
    await page.getByText('View all 7 comments', { exact: true }).click();
    await page.getByText('Comments couldn’t be loaded. Select View all to retry.').waitFor();
    assert.equal(await page.getByText('View all 7 comments', { exact: true }).count(), 1);
    failComments = false;
    await page.getByText('View all 7 comments', { exact: true }).click();
    await page.getByText('Thread comment 0', { exact: true }).waitFor();
    assert.equal(await page.getByText(/^Thread comment /).count(), 6);
    assert.equal(await page.getByText('Show less', { exact: true }).count(), 1);
    assert.deepEqual(errors, []);
    console.log('PASS: desktop/mobile quick picks, categories, keyboard, recents, selected state, bounds; reaction details failure/retry; comment write preservation, expansion, failure/retry.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
