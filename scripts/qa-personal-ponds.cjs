const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures, saved, uid } = require('./qa-writing.cjs');

async function run() {
  const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const state = await fixtures(context);
    const friends = [{ id: 'player', display_name: 'Jamie' }, { id: 'parent', display_name: 'Dad' }];
    let ponds = [];
    await context.route('**/rest/v1/friendships?**', route => route.fulfill({ json: friends.map(f => ({ id: 'link-' + f.id, user_id_1: uid, user_id_2: f.id })) }));
    await context.route('**/rest/v1/profiles?**', route => new URL(route.request().url()).searchParams.get('id')?.startsWith('in.')
      ? route.fulfill({ json: friends }) : route.fallback());
    await context.route('**/rest/v1/personal_pond_choices?**', route => route.fulfill({ json: ponds }));
    await context.route('**/rest/v1/personal_ponds?**', route => {
      const fields = route.request().postDataJSON();
      assert.deepEqual(fields.friendship_ids, ['link-player']);
      ponds = [{ id: 'wow', name: fields.name, recipient_ids: ['player'], recipient_names: ['Jamie'] }];
      return route.fulfill({ json: { id: 'wow' } });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const button = name => page.getByRole('button', { name });
    await page.goto(url);
    await button('Start a post').click();
    await button(/Share with.*All friends/).click();
    await button('Manage Ponds in Friends').click();
    await button('New Pond').click();
    await page.getByRole('textbox', { name: 'Pond name' }).fill('WoW');
    await page.getByRole('checkbox', { name: 'Jamie' }).click();
    await button('Save Pond').click();
    await button('Edit WoW').waitFor();
    await button(/← Friends/).click();
    await button(/Share with.*All friends/).click();
    await button(/WoW · 1/).click();
    await page.getByRole('textbox', { name: 'Your post' }).fill('Raid tonight?');
    await saved(page);
    // A changed Pond must be reviewed before a restored draft can reach new people.
    ponds[0] = { ...ponds[0], recipient_ids: ['parent', 'player'], recipient_names: ['Dad', 'Jamie'] };
    await page.reload();
    await page.getByText('Your saved audience has changed. Choose who can see this post.').waitFor();
    assert.ok(await button('Post to WoW').isDisabled());
    ponds[0] = { ...ponds[0], recipient_ids: ['player'], recipient_names: ['Jamie'] };
    await page.reload();
    await button('Post to WoW').click();
    await page.getByText('Your moment is in the pond.').waitFor();
    assert.deepEqual(state.writes.map(({ pond_id, recipient_ids, content }) => ({ pond_id, recipient_ids, content })),
      [{ pond_id: 'wow', recipient_ids: ['player'], content: 'Raid tonight?' }]);
    await button('Start a post').click();
    await button(/Share with.*All friends/).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: create a Pond in Friends, select it, restore the draft, and publish to the selected friend.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
