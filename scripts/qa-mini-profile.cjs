const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { fixtures, uid } = require('./qa-writing.cjs');

const origin = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
const out = path.resolve('.expo/qa-mini-profile');
const friendId = '22222222-2222-4222-8222-222222222222';

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    fs.mkdirSync(out, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await fixtures(context);
    const pins = ['Found a heron on the morning walk.', 'The little bookshop on Queen Street.'].map((content, i) => ({
      id: 'pin-' + i, user_id: friendId, content, created_at: '2026-11-' + (20 - i) + 'T12:00:00Z', is_pinned: true,
    }));
    const friend = { id: friendId, display_name: 'Jamie Park', avatar_url: origin + '/icon-192.png', bio: 'Usually out walking by the water.', banner_colour: 'pond' };
    let failBannerSave = false;
    pins[1].image_url = [friendId + '/photo.png'];
    await context.route('**/storage/v1/object/authenticated/post-images/**', route =>
      route.fulfill({ path: path.resolve('assets/frog.png'), contentType: 'image/png' }));
    await context.route('**/rest/v1/profiles?**', route => {
      const query = new URL(route.request().url()).searchParams;
      if (route.request().method() === 'PATCH') {
        assert.equal(query.get('id'), 'eq.' + friendId);
        assert.deepEqual(route.request().postDataJSON(), { banner_colour: 'lilac' });
        if (failBannerSave) return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
        friend.banner_colour = 'lilac';
        return route.fulfill({ json: { banner_colour: friend.banner_colour } });
      }
      return query.get('id') === 'eq.' + friendId ? route.fulfill({ json: friend }) : route.fallback();
    });
    let failPins = false;
    await context.route('**/rest/v1/posts?**', route => {
      const query = new URL(route.request().url()).searchParams;
      if (query.get('is_pinned') === 'eq.true') {
        assert.equal(query.get('limit'), '3');
        assert.equal(query.get('order'), 'created_at.desc,id.desc');
        const owner = query.get('user_id');
        assert.ok([friendId, uid].some(id => owner === 'eq.' + id));
        return failPins ? route.fulfill({ status: 503, json: { message: 'Fixture unavailable' } })
          : route.fulfill({ json: owner === 'eq.' + friendId ? pins : [] });
      }
      if (query.get('id') === 'eq.pin-0') return route.fulfill({ json: pins[0] });
      return route.fallback();
    });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.setDefaultTimeout(15000);
    await page.goto(origin);
    const trigger = page.getByRole('button', { name: 'Open Jamie Park’s mini profile' }).first();
    const card = page.getByTestId('mini-profile');
    await trigger.click();
    await card.getByText(pins[0].content).waitFor();
    await card.getByText(friend.bio).waitFor();
    assert.equal(await card.getByRole('button', { name: 'Edit banner' }).count(), 0);
    await card.getByLabel('Post photo').first().waitFor();
    const authorBox = await trigger.boundingBox(), desktop = await card.boundingBox();
    assert.ok(desktop.x >= authorBox.x + authorBox.width, 'desktop preview appears beside the author');
    await card.screenshot({ path: path.join(out, 'desktop.png') });
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    assert.ok(await trigger.evaluate(el => el === document.activeElement), 'dismissal restores the trigger focus');
    await trigger.click();
    await page.mouse.click(6, 6);
    await card.waitFor({ state: 'detached' });
    await page.getByLabel('My profile', { exact: true }).click();
    await card.getByText('No pinned posts to show.').waitFor();
    await card.getByRole('button', { name: 'Close mini profile' }).click();
    failPins = true;
    await trigger.click();
    await card.getByText('Couldn’t load this profile.').waitFor();
    failPins = false;
    await card.getByRole('button', { name: 'Try again' }).click();
    await card.getByText(pins[0].content).waitFor();
    await page.setViewportSize({ width: 375, height: 667 });
    const box = await card.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 376 && box.y + box.height <= 668);
    await card.screenshot({ path: path.join(out, 'mobile.png') });
    await card.getByText(pins[0].content).click();
    await card.waitFor({ state: 'detached' });
    await page.getByText(pins[0].content, { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Open Jamie Park’s mini profile' }).last().click();
    await card.getByRole('button', { name: 'View full profile' }).click();
    await page.getByText('Back to Feed', { exact: true }).last().waitFor();
    await page.evaluate(() => localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'night', atmosphere: 'still' })));
    await page.reload();
    await trigger.click();
    await card.getByText(friend.bio).waitFor();
    await card.screenshot({ path: path.join(out, 'night.png') });
    async function switchViewer(id) {
      await page.evaluate(id => {
        const key = 'sb-pond-preview-auth-token', session = JSON.parse(localStorage.getItem(key));
        session.user.id = id;
        localStorage.setItem(key, JSON.stringify(session));
        localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'day', atmosphere: 'still' }));
      }, id);
      await page.reload();
    }
    await switchViewer(friendId);
    await page.getByLabel('My profile', { exact: true }).click();
    const button = name => card.getByRole('button', { name, exact: true });
    const bannerFill = () => card.getByTestId('profile-banner').evaluate(el => getComputedStyle(el).backgroundColor);
    await button('Edit banner').click();
    const originalFill = await bannerFill();
    await button('Rose').click();
    assert.notEqual(await bannerFill(), originalFill);
    await button('Cancel').click();
    assert.equal(await bannerFill(), originalFill);
    await button('Edit banner').click();
    await button('Lilac').click();
    const chosenFill = await bannerFill();
    await card.screenshot({ path: path.join(out, 'banner-colours.png') });
    failBannerSave = true;
    await button('Save banner').click();
    await card.getByRole('alert').waitFor();
    assert.equal(friend.banner_colour, 'pond');
    failBannerSave = false;
    await button('Save banner').click();
    await button('Edit banner').waitFor();
    assert.equal(friend.banner_colour, 'lilac');
    await switchViewer(uid);
    await trigger.click();
    await card.getByText(friend.bio).waitFor();
    assert.equal(await bannerFill(), chosenFill);
    assert.equal(await button('Edit banner').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: mini profile navigation, pinned posts, banner preview, cancel, save retry, and saved colour shown to another viewer.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
