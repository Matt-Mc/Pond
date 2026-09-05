const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures, book, uid, saved } = require('./qa-writing.cjs');
const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
const out = path.resolve('.expo/qa-events'); fs.mkdirSync(out, { recursive: true });
async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const base = await fixtures(context);
    const stamp = new Date().toISOString();
    const friendEvent = { id: 'friend-event', user_id: '22222222-2222-4222-8222-222222222222', content: 'Bring your favourite snack.', image_url: [], created_at: stamp, updated_at: stamp,
      profile_id: '22222222-2222-4222-8222-222222222222', profile_display_name: 'Jamie Park', profile_created_at: stamp, profile_updated_at: stamp,
      event_title: 'An evening by the water', event_starts_at: '2099-09-15T22:30:00Z', event_ends_at: '2099-09-16T00:00:00Z', event_timezone: 'America/Toronto', event_location: 'Lakeside Park · West gate', event_cancelled: false };
    const events = [friendEvent], responses = [];
    let failRsvp = false, failEdit = false;
    await context.route('https://pond-preview.supabase.co/**', async route => {
      const request = route.request(), u = new URL(request.url()), name = u.pathname.split('/').pop();
      let data, status = 200;
      if (request.method() === 'HEAD' || request.method() === 'OPTIONS') return route.fallback();
      if (name === 'get_feed_page') data = events;
      else if (name === 'posts') {
        const id = u.searchParams.get('id')?.replace(/^eq\./, '');
        if (request.method() === 'POST') {
          const input = request.postDataJSON(); base.writes.push(input);
          const created = { ...friendEvent, ...input, id: 'own-event', profile_id: uid, profile_display_name: 'Alex Reed' }; events.unshift(created); data = { id: created.id };
        } else if (request.method() === 'PATCH') {
          if (failEdit) { status = 503; data = { message: 'Fixture offline' }; }
          else { const event = events.find(event => event.id === id); Object.assign(event, request.postDataJSON()); data = event; }
        } else data = id?.startsWith('in.') ? events : events.find(event => event.id === id) || events;
      } else if (name === 'event_rsvps') {
        const id = u.searchParams.get('post_id')?.replace(/^eq\./, '');
        if (request.method() === 'POST') {
          if (failRsvp) { status = 503; data = { message: 'Fixture offline' }; }
          else { const input = request.postDataJSON(), prior = responses.findIndex(r => r.post_id === input.post_id); if (prior >= 0) responses.splice(prior, 1); responses.push(input); data = [input]; }
        } else if (request.method() === 'DELETE') { const prior = responses.findIndex(r => r.post_id === id); data = responses.splice(prior, 1); }
        else data = responses.filter(r => r.post_id === id);
      } else return route.fallback();
      await route.fulfill({ status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
    });
    const page = await context.newPage(), errors = []; page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => dialog.accept()); page.setDefaultTimeout(15000);
    await page.goto(url); await page.getByRole('button', { name: 'Start a post', exact: true }).click({ timeout: 90000 });
    await page.getByRole('button', { name: 'Plan an event', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Dismiss getting started' }).click();
    await page.getByRole('button', { name: 'Plan an event', exact: true }).click();
    await page.getByRole('button', { name: 'Share event', exact: true }).click();
    await page.getByText('Give your event a name.', { exact: true }).waitFor(); assert.equal(base.writes.length, 0);
    await page.getByRole('textbox', { name: 'Event name', exact: true }).fill('Sunday supper');
    await page.getByLabel('Event date', { exact: true }).fill('2099-09-20');
    await page.getByLabel('Event time', { exact: true }).fill('18:00');
    await page.getByRole('button', { name: '1.5 hr', exact: true }).click();
    await page.getByRole('textbox', { name: 'Event location', exact: true }).fill('Our kitchen'); await saved(page);
    await page.screenshot({ path: path.join(out, 'event-composer-desktop.png') });
    await page.reload(); await page.getByRole('textbox', { name: 'Event name', exact: true }).waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Event name', exact: true }).inputValue(), 'Sunday supper');
    assert.equal((await book(page)).drafts.find(d => d.event).event.durationMinutes, 90);
    await page.getByRole('button', { name: 'Share event', exact: true }).click();
    await page.getByTestId('event-own-event').waitFor(); assert.equal(base.writes[0].content, ''); assert.equal(base.writes[0].event_title, 'Sunday supper');
    const own = page.getByTestId('event-own-event'), friend = page.getByTestId('event-friend-event');
    await own.getByText('1 going · 0 maybe · You’re hosting', { exact: true }).waitFor();
    await own.getByRole('button', { name: 'Edit event', exact: true }).click();
    await own.getByRole('textbox', { name: 'Event name', exact: true }).fill('Sunday potluck');
    failEdit = true; await own.getByRole('button', { name: 'Save event', exact: true }).click();
    await own.getByText('Event changes weren’t saved. Please try again.', { exact: true }).waitFor();
    assert.equal(events[0].event_title, 'Sunday supper');
    failEdit = false; await own.getByRole('button', { name: 'Save event', exact: true }).click();
    await own.getByRole('heading', { name: 'Sunday potluck', exact: true }).waitFor();
    await friend.getByText('1 going · 0 maybe', { exact: true }).waitFor();
    failRsvp = true; await friend.getByRole('button', { name: 'Going', exact: true }).click();
    await friend.getByText('Your response wasn’t saved. The event may have changed; please try again.', { exact: true }).waitFor(); assert.equal(responses.length, 0);
    failRsvp = false; await friend.getByRole('button', { name: 'Going', exact: true }).click();
    await friend.getByText('2 going · 0 maybe', { exact: true }).waitFor();
    await friend.getByRole('button', { name: 'Maybe', exact: true }).click(); await friend.getByText('1 going · 1 maybe', { exact: true }).waitFor();
    await page.reload(); await friend.getByText('1 going · 1 maybe', { exact: true }).waitFor();
    assert.equal(await friend.getByRole('button', { name: 'Maybe', exact: true }).getAttribute('aria-pressed'), 'true');
    const downloaded = page.waitForEvent('download'); await friend.getByRole('button', { name: 'Add to calendar', exact: true }).click();
    const download = await downloaded; const ics = fs.readFileSync(await download.path(), 'utf8'); assert.match(ics, /DTSTART:20990915T223000Z/);
    await friend.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(out, 'event-card-desktop.png') });
    await page.setViewportSize({ width: 390, height: 844 }); await friend.scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: path.join(out, 'event-card-mobile.png') });
    await own.getByRole('button', { name: 'Cancel event', exact: true }).click(); await own.getByText('CANCELLED', { exact: true }).waitFor();
    assert.equal(await own.getByRole('button', { name: 'Add to calendar', exact: true }).count(), 0);
    friendEvent.event_cancelled = true; await page.reload(); await friend.getByText('CANCELLED', { exact: true }).waitFor();
    assert.equal(await friend.getByRole('button', { name: 'Going', exact: true }).isDisabled(), true);
    assert.deepEqual(errors, []);
    console.log('Event creation, draft restore, validation, host edit/cancel, RSVP failure/change/reload, calendar export and mobile layout passed.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
