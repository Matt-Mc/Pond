const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures } = require('./qa-writing.cjs');

const origin = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const baseline = process.argv.includes('--baseline');
const host = '11111111-1111-4111-8111-111111111111';
const emailId = '22222222-2222-4222-8222-222222222222';
const googleId = '33333333-3333-4333-8333-333333333333';
const keyFor = number => '11111111-2222-4333-8444-' + String(number).padStart(12, '0');
const inviteUrl = key => origin + '/invite/' + key;
const api = 'https://pond-preview.supabase.co/**';
const callback = '#access_token=fixture&refresh_token=fixture&token_type=bearer&expires_in=3600';
const stamp = new Date().toISOString();
const moments = [
  { id: 'first', content: 'My first update' },
  { id: 'second', content: 'My second update' },
  { id: 'published-1', content: 'Hello from my pond', event_title: 'An invitation-only title',
    event_starts_at: new Date(Date.parse(stamp) + 86400000).toISOString(),
    event_ends_at: new Date(Date.parse(stamp) + 90000000).toISOString(), event_timezone: 'UTC',
    image_url: [host + '/private-moment.jpg'] },
].map((post, index) => ({ ...post, user_id: host, created_at: new Date(Date.parse(stamp) - (2 - index) * 86400000).toISOString(), updated_at: stamp }));
const target = moments[2];
const phone = { viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' };
const button = (page, name) => page.getByRole('button', { name, exact: true });
const referrals = ['get_invite_stats', 'get_top_inviters', 'get_user_referrals'];

function fixtureResponse(route, json, status = 200) {
  return route.fulfill({ status, json, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' } });
}

async function publishFromTour(page, selected = false) {
  await page.goto(origin);
  await button(page, 'Take a quick tour of Pond').click();
  await button(page, 'Get started').click();
  await button(page, 'Skip this step').click();
  if (selected) {
    await page.getByRole('button', { name: /Share with.*All friends/ }).click();
    await page.getByRole('button', { name: /Book club.*1/ }).click();
  }
  await page.getByRole('textbox', { name: 'Your post', exact: true }).fill(target.content);
  await button(page, selected ? 'Post to Book club' : 'Post').click();
  await page.getByText('Step 4 of 4').waitFor();
}

async function reloadSender(page, id) {
  await page.evaluate(accountId => {
    const key = 'sb-pond-preview-auth-token';
    const session = JSON.parse(localStorage.getItem(key));
    session.user.id = accountId;
    localStorage.setItem(key, JSON.stringify(session));
  }, id);
  await page.reload();
}

async function sendMoment(browser, key, { retry = false, resume = false, selected = false } = {}) {
  const context = await browser.newContext({ ...phone, permissions: ['clipboard-read', 'clipboard-write'] });
  try {
    const state = await fixtures(context);
    const preShare = [], creates = [], eligibilityChecks = [];
    const pond = { id: 'book-club', name: 'Book club', owner_id: host, recipient_ids: [emailId], recipient_names: ['Alex'] };
    context.on('request', request => {
      const name = new URL(request.url()).pathname.split('/').pop();
      if (referrals.includes(name)) preShare.push(name);
    });
    await context.route('**/rest/v1/personal_pond_choices?**', route => fixtureResponse(route, [pond]));
    await context.route('**/rest/v1/posts?**', route => {
      const request = route.request();
      const params = new URL(request.url()).searchParams;
      if (request.method() !== 'GET' || params.get('select') !== 'pond_id,recipient_ids') return route.fallback();
      assert.equal(params.get('id'), 'eq.' + target.id);
      assert.equal(params.get('user_id'), 'eq.' + host);
      eligibilityChecks.push(params.get('id'));
      assert.equal(state.writes.length, 1);
      const { pond_id = null, recipient_ids = null } = state.writes[0];
      return fixtureResponse(route, [{ pond_id, recipient_ids }]);
    });
    await context.route('**/rpc/create_personal_invite', route => {
      assert.ok(baseline, 'direct share never creates an untargeted link');
      return fixtureResponse(route, key);
    });
    await context.route('**/rpc/create_moment_invite', route => {
      creates.push(route.request().postDataJSON());
      if (retry && creates.length === 1) return fixtureResponse(route, { message: 'Fixture unavailable' }, 503);
      return fixtureResponse(route, key);
    });
    await context.addInitScript(() => {
      window.pondFixtureShares = [];
      Object.defineProperty(navigator, 'share', { value: async data => {
        window.pondFixtureShares.push(data);
        if (window.pondFixtureShares.length === 1) throw new DOMException('Share cancelled', 'AbortError');
      } });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(20000);
    await publishFromTour(page, selected);
    if (selected) {
      await page.getByText(/A link to this moment requires an All friends audience/).waitFor();
      assert.equal(await button(page, 'Invite a friend to this moment').count(), 0);
      await button(page, 'Send a general invite').waitFor();
      assert.deepEqual(state.writes[0].recipient_ids, pond.recipient_ids);
      assert.equal(state.writes[0].pond_id, pond.id);
      await button(page, 'Go to my feed').click();
      await page.getByTestId('welcome-card').waitFor({ state: 'hidden' });
      assert.deepEqual(creates, []);
    } else if (baseline) {
      await button(page, 'Invite a friend').click();
      await button(page, 'Create personal link').click();
      await page.getByText(inviteUrl(key), { exact: true }).waitFor();
      assert.deepEqual(preShare.sort(), referrals);
    } else {
      const openShare = button(page, 'Invite a friend to this moment');
      await openShare.click();
      if (retry) {
        await page.getByRole('alert').filter({ hasText: /Couldn’t create your invite link/ }).waitFor();
        assert.equal(state.writes.length, 1);
        if (resume) {
          await page.evaluate(accountId => localStorage.setItem('pond.welcome.v1:' + accountId, 'invite'), googleId);
          await reloadSender(page, googleId);
          await button(page, 'Continue your Pond tour').click();
          await page.getByText('Step 4 of 4').waitFor();
          await button(page, 'Send a general invite').waitFor();
          assert.equal(await openShare.count(), 0, 'the other account keeps its legacy general invite step');
          assert.equal(eligibilityChecks.length, 1, 'the other account never checks the sender’s post');

          await reloadSender(page, host);
          await button(page, 'Continue your Pond tour').click();
          await page.getByText('Step 4 of 4').waitFor();
          await openShare.waitFor({ timeout: 5000 });
          assert.deepEqual(eligibilityChecks, ['eq.' + target.id, 'eq.' + target.id],
            'resuming the original account rechecks the published moment');
          assert.equal(state.writes.length, 1, 'resuming must not publish another post');
          await openShare.click();
        } else {
          await button(page, 'Retry invite').click();
        }
      }
      const link = page.getByText(inviteUrl(key), { exact: true });
      await link.waitFor();
      await button(page, 'Copy link').click();
      await page.getByText('Invite link copied.', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), inviteUrl(key));
      await button(page, 'Share link').click();
      await button(page, 'Close sharing').click();
      await link.waitFor({ state: 'hidden' });
      await openShare.click();
      await link.waitFor();
      await button(page, 'Share link').click();
      assert.deepEqual(await page.evaluate(() => window.pondFixtureShares.map(share => share.url)), [inviteUrl(key), inviteUrl(key)]);
      await button(page, 'Close sharing').click();
      await button(page, 'Go to my feed').click();
      await page.getByTestId('welcome-card').waitFor({ state: 'hidden' });
      assert.deepEqual(creates, Array.from({ length: retry ? 2 : 1 }, () => ({ p_code_id: 'invite', p_post_id: target.id })));
    }
    assert.equal(state.writes.length, 1);
    assert.equal(state.writes[0].content, target.content);
    assert.deepEqual(errors, []);
    if (!baseline) assert.deepEqual(preShare, []);
    return preShare;
  } finally { await context.close(); }
}

function recipientScenario(browser, { id = emailId, key = keyFor(1), kind = 'targeted' } = {}) {
  const user = { id, email: id + '@example.test', aud: 'authenticated', role: 'authenticated',
    created_at: stamp, user_metadata: {}, app_metadata: {}, identities: [] };
  const state = { acceptRequests: 0, inviteUses: 0, postReads: [], replies: [], errors: [], emailReturn: '', googleReturn: '' };
  async function open() {
    const context = await browser.newContext(phone);
    await context.routeWebSocket('wss://pond-preview.supabase.co/**', () => {});
    await context.route(api, async route => {
      const request = route.request(), url = new URL(request.url()), name = url.pathname.split('/').pop();
      const method = request.method();
      const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
      let data = [];
      if (name === 'preview_connection_invite') {
        assert.deepEqual(request.postDataJSON(), { p_key: key });
        if (kind !== 'expired') data = [{ inviter_name: 'Jamie', personal: kind !== 'signup', own_invite: false }];
      } else if (name === 'signup') {
        state.emailReturn = url.searchParams.get('redirect_to');
        data = user;
      } else if (name === 'authorize') {
        state.googleReturn = url.searchParams.get('redirect_to');
        return route.fulfill({ status: 302, headers: { location: origin + '/' + callback } });
      } else if (name === 'user') {
        data = user;
      } else if (name === 'profiles') {
        const profileId = url.searchParams.get('id')?.replace(/^eq\./, '');
        data = [{ id: profileId || id, display_name: profileId === host ? 'Jamie' : 'Friend', created_at: stamp }];
      } else if (name === (baseline ? 'accept_connection_invite' : 'accept_connection_invite_with_target')) {
        assert.deepEqual(request.postDataJSON(), { p_key: key });
        state.acceptRequests++;
        if (kind === 'used') return fixtureResponse(route, { message: 'Invite unavailable' }, 400);
        if (state.acceptRequests === 1 && kind !== 'signup') state.inviteUses++;
        data = [{
          inviter_id: host, connection_status: kind === 'signup' ? 'pending' : 'accepted',
          ...(!baseline && {
            is_targeted: !['general', 'general-retry', 'signup'].includes(kind),
            target_post_id: ['targeted', 'targeted-retry', 'inaccessible'].includes(kind) ? target.id : null,
          }),
        }];
      } else if (name === 'posts' && method === 'GET') {
        const params = url.searchParams;
        const postId = params.get('id')?.replace(/^eq\./, '');
        state.postReads.push({ postId, order: params.get('order'), select: params.get('select') });
        const exactLookup = postId === target.id && params.get('select') === 'id';
        if (state.postReads.length === 1 && (kind === 'general-retry' || (kind === 'targeted-retry' && exactLookup))) {
          return fixtureResponse(route, { message: 'Temporarily unavailable' }, 503);
        }
        const visible = kind === 'general-retry' ? [] : ['deleted', 'inaccessible'].includes(kind) ? moments.slice(0, 2) : moments;
        if (postId) data = visible.filter(post => post.id === postId);
        else if (params.get('limit') === '1') {
          assert.equal(params.get('order'), 'created_at.asc,id.asc');
          data = visible.slice(0, 1);
        } else data = visible;
      } else if (name === 'post_comments' && method === 'POST') {
        const reply = request.postDataJSON();
        state.replies.push(reply);
        data = [{ ...reply, id: 'comment-' + state.replies.length, created_at: stamp }];
      }
      if (request.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(data)) data = data[0] || null;
      await fixtureResponse(route, data);
    });
    const page = await context.newPage();
    page.on('pageerror', error => state.errors.push(error.message));
    page.setDefaultTimeout(20000);
    return { context, page };
  }
  return { open, state, user, key };
}

async function join(scenario) {
  const visit = await scenario.open();
  const { page } = visit;
  await page.goto(inviteUrl(scenario.key));
  await page.getByText('Jamie invited you to Pond', { exact: true }).waitFor();
  for (const text of [target.content, target.event_title]) assert.equal(await page.getByText(text, { exact: true }).count(), 0);
  assert.equal(await page.locator('img[src*="private-moment.jpg"]').count(), 0);
  assert.deepEqual(scenario.state.postReads, []);
  assert.equal(scenario.state.acceptRequests, 0);
  await button(page, 'Join or log in').click();
  return visit;
}

async function replyToMoment(scenario, visit, expected, retryLookup = false) {
  const { state, user } = scenario;
  const { page } = visit;
  await button(page, 'Accept connection').waitFor();
  assert.equal(state.acceptRequests, 0);
  assert.deepEqual(state.postReads, []);
  await button(page, 'Accept connection').click();
  if (retryLookup) {
    const retryable = page.getByRole('alert').filter({ hasText: /Couldn’t finish opening your invitation/ });
    const unavailable = page.getByText(/This moment is unavailable/);
    await retryable.or(unavailable).waitFor();
    assert.equal(await retryable.count(), 1, 'a 503 must leave the exact-moment lookup retryable');
    assert.equal(await unavailable.count(), 0);
    assert.equal(state.acceptRequests, 1);
    assert.equal(state.inviteUses, 1);
    assert.deepEqual(state.replies, []);
    await button(page, 'Accept connection').click();
  }
  await page.getByText(expected.content, { exact: true }).waitFor();
  for (const post of moments.filter(post => post !== expected)) {
    assert.equal(await page.getByText(post.content, { exact: true }).count(), 0);
  }
  const box = page.getByPlaceholder('Add a comment...');
  const content = 'So glad you shared this!';
  await box.fill(content);
  await box.press('Enter');
  await page.getByText(content, { exact: true }).waitFor();
  assert.deepEqual(state.replies, [{ post_id: expected.id, user_id: user.id, content }]);
  assert.equal(state.acceptRequests, retryLookup ? 2 : 1);
  assert.equal(state.inviteUses, 1);
  assert.deepEqual(state.errors, []);
  if (!baseline) {
    const expectedReads = retryLookup ? ['id', 'id', '*'] : ['id', '*'];
    assert.deepEqual(state.postReads.slice(0, expectedReads.length).map(({ postId, select }) => [postId, select]),
      expectedReads.map(select => [target.id, select]));
    assert.ok(state.postReads.every(read => read.postId === target.id));
  }
}

async function emailJourney(browser, key) {
  const scenario = recipientScenario(browser, { key });
  const signup = await join(scenario);
  try {
    await signup.page.getByLabel('Email', { exact: true }).fill(scenario.user.email);
    await signup.page.getByLabel('Password', { exact: true }).fill('sample-pass-123');
    await signup.page.getByLabel('Confirm password').fill('sample-pass-123');
    await signup.page.getByText('Create account with email', { exact: true }).click();
    await signup.page.getByText(/Check your email to confirm/).waitFor();
    assert.equal(scenario.state.emailReturn, inviteUrl(key));
  } finally { await signup.context.close(); }

  const confirmed = await scenario.open();
  try {
    await confirmed.page.goto(scenario.state.emailReturn + callback);
    await replyToMoment(scenario, confirmed, baseline ? moments[0] : target);
  } finally { await confirmed.context.close(); }
}

async function googleJourney(browser, key) {
  const scenario = recipientScenario(browser, { id: googleId, key });
  const google = await join(scenario);
  try {
    await google.page.getByText('Continue with Google', { exact: true }).click();
    await replyToMoment(scenario, google, target);
    assert.equal(scenario.state.googleReturn, inviteUrl(key));
  } finally { await google.context.close(); }
}

async function checkExactLookupRetry(browser) {
  const key = keyFor(5);
  const scenario = recipientScenario(browser, { key, kind: 'targeted-retry' });
  const visit = await scenario.open();
  try {
    await visit.page.goto(inviteUrl(key) + callback);
    await replyToMoment(scenario, visit, target, true);
    console.log('PASS: a failed exact-post lookup retries on the same invite, consumes one use and sends one reply to the original moment.');
  } finally { await visit.context.close(); }
}

async function checkSenderResume(browser) {
  await sendMoment(browser, keyFor(4), { retry: true, resume: true });
  console.log('PASS: reload after failed creation restores the original account’s moment, rechecks eligibility and retries without republishing.');
}

async function checkRecipientFallback(browser, { key, kind }) {
  const scenario = recipientScenario(browser, { key, kind });
  const { state } = scenario;
  const { context, page } = await scenario.open();
  try {
    await page.goto(inviteUrl(key) + callback);
    if (kind === 'expired') {
      await page.getByText(/This invitation is unavailable/).waitFor();
      assert.equal(await button(page, 'Accept connection').count(), 0);
    } else if (kind === 'skip') {
      await button(page, 'Skip invitation').click();
      await page.getByTestId('welcome-card').waitFor();
    } else {
      await button(page, kind === 'signup' ? 'Connect with friend' : 'Accept connection').click();
      if (kind === 'used') await page.getByText(/This invitation is unavailable/).waitFor();
      if (kind === 'signup') await page.getByText(/Friend request sent/).waitFor();
      if (kind === 'general') {
        await page.getByText(moments[0].content, { exact: true }).waitFor();
        assert.deepEqual(state.postReads.map(read => read.postId), [undefined, moments[0].id]);
      }
      if (kind === 'general-retry') {
        await page.getByRole('alert').filter({ hasText: /Couldn’t finish opening your invitation/ }).waitFor();
        await button(page, 'Accept connection').click();
        await page.getByText(/Jamie hasn’t shared an update yet/).waitFor();
        assert.equal(state.postReads.length, 2);
      }
      if (kind === 'deleted' || kind === 'inaccessible') {
        await page.getByText(/This moment is unavailable/).waitFor();
        await button(page, 'Continue to Pond').waitFor();
      }
    }
    if (!['general', 'general-retry', 'inaccessible'].includes(kind)) assert.deepEqual(state.postReads, []);
    if (kind === 'inaccessible') assert.deepEqual(state.postReads, [{ postId: target.id, order: null, select: 'id' }]);
    const expectedAccepts = { skip: 0, expired: 0, 'general-retry': 2 };
    assert.equal(state.acceptRequests, expectedAccepts[kind] ?? 1);
    if (['deleted', 'inaccessible'].includes(kind)) {
      await button(page, 'Continue to Pond').click();
      await page.getByTestId('welcome-card').waitFor();
    }
    assert.deepEqual(state.replies, []);
    assert.deepEqual(state.errors, []);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    if (process.argv.includes('--sender-reload')) return await checkSenderResume(browser);
    if (process.argv.includes('--recipient-retry')) return await checkExactLookupRetry(browser);
    const emailKey = keyFor(1), googleKey = keyFor(2);
    const preShare = await sendMoment(browser, emailKey, { retry: !baseline });
    await emailJourney(browser, emailKey);
    if (baseline) {
      console.log('PASS: baseline lands and replies on first of three visible posts; intended post is third.');
      console.log('Pre-share referral/statistics/leaderboard requests: ' + preShare.length + ' (' + preShare.join(', ') + ').');
      return;
    }
    await sendMoment(browser, googleKey);
    await googleJourney(browser, googleKey);
    await sendMoment(browser, keyFor(3), { selected: true });
    await checkSenderResume(browser);
    await checkExactLookupRetry(browser);
    for (const [index, kind] of ['expired', 'used', 'skip', 'deleted', 'inaccessible', 'general', 'general-retry', 'signup'].entries()) {
      await checkRecipientFallback(browser, { key: kind === 'signup' ? 'TESTPOND' : keyFor(index + 10), kind });
      console.log('PASS: ' + kind + ' invitation.');
    }
    console.log('PASS: fresh email and Google recipients explicitly accept, open the third of three moments, and each send exactly one reply there.');
    console.log('PASS: preview exposes no post content; retry, copy, share, and cancel keep one published post; selected audience is preserved.');
    console.log('Pre-share referral/statistics/leaderboard requests: ' + preShare.length + ' on the direct path.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
