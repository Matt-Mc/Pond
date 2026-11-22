const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures } = require('./qa-writing.cjs');

const origin = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const host = '11111111-1111-4111-8111-111111111111';
const recipient = '22222222-2222-4222-8222-222222222222';
const key = '11111111-2222-4333-8444-555555555555';
const inviteUrl = origin + '/invite/' + key;
const api = 'https://pond-preview.supabase.co/**';
const stamp = new Date().toISOString();
const user = { id: recipient, email: 'friend@example.test', aud: 'authenticated', role: 'authenticated',
  created_at: stamp, user_metadata: {}, app_metadata: {}, identities: [] };
const callback = '#access_token=fixture&refresh_token=fixture&token_type=bearer&expires_in=3600';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const sender = await browser.newContext({ serviceWorkers: 'block' });
    await fixtures(sender);
    await sender.route('**/rpc/create_personal_invite', route => route.fulfill({ json: key }));
    const share = await sender.newPage();
    await share.goto(origin);
    await share.getByRole('button', { name: 'Take a quick tour of Pond' }).click();
    await share.getByRole('button', { name: 'Get started' }).click();
    await share.getByRole('button', { name: 'Skip this step' }).click();
    await share.getByRole('textbox', { name: 'Your post', exact: true }).fill('Hello from my pond');
    await share.getByRole('button', { name: 'Post', exact: true }).click();
    await share.getByRole('button', { name: 'Invite a friend', exact: true }).click();
    await share.getByRole('button', { name: 'Create personal link' }).click();
    await share.getByText(inviteUrl, { exact: true }).waitFor();
    await sender.close();

    let accepted = 0, postReads = 0, reply, emailReturn, googleReturn;
    let failFirstUpdate = false, emptyFeed = false;
    const errors = [];
    async function openRecipient() {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
      await context.routeWebSocket('wss://pond-preview.supabase.co/**', () => {});
      await context.route(api, async route => {
        const req = route.request(), url = new URL(req.url()), name = url.pathname.split('/').pop();
        const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
        let data = [];
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (name === 'preview_connection_invite') data = [{ inviter_name: 'Jamie', personal: true, own_invite: false }];
        if (name === 'signup') { emailReturn = url.searchParams.get('redirect_to'); data = user; }
        if (name === 'authorize') {
          googleReturn = url.searchParams.get('redirect_to');
          return route.fulfill({ status: 302, headers: { location: origin + '/' + callback } });
        }
        if (name === 'user') data = user;
        if (name === 'profiles') data = [{ id: recipient, display_name: 'Friend', created_at: stamp }];
        if (name === 'accept_connection_invite') { accepted++; data = [{ inviter_id: host, connection_status: 'accepted' }]; }
        if (name === 'posts' && req.method() === 'GET') {
          postReads++;
          if (failFirstUpdate) {
            failFirstUpdate = false;
            return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' }, headers });
          }
          data = [{ id: 'first', user_id: host, content: 'My first update', created_at: stamp, updated_at: stamp }];
          if (emptyFeed) data = [];
        }
        if (name === 'post_comments' && req.method() === 'POST') {
          reply = req.postDataJSON();
          data = [{ ...reply, id: 'comment', created_at: stamp }];
        }
        if (req.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(data)) data = data[0] || null;
        await route.fulfill({ json: data, headers });
      });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(15000);
      return { context, page };
    }
    const signup = await openRecipient();
    await signup.page.goto(inviteUrl);
    await signup.page.getByText('Jamie invited you to Pond', { exact: true }).waitFor();
    await signup.page.getByRole('button', { name: 'Join or log in' }).click();
    await signup.page.getByLabel('Email', { exact: true }).fill(user.email);
    await signup.page.getByLabel('Password', { exact: true }).fill('sample-pass-123');
    await signup.page.getByLabel('Confirm password').fill('sample-pass-123');
    await signup.page.getByText('Create account with email', { exact: true }).click();
    await signup.page.getByText(/Check your email to confirm/).waitFor();
    assert.equal(emailReturn, inviteUrl);
    await signup.context.close();

    const confirmed = await openRecipient();
    await confirmed.page.goto(emailReturn + callback);
    await confirmed.page.getByRole('button', { name: 'Accept connection' }).waitFor();
    assert.equal(accepted, 0); assert.equal(postReads, 0);
    await confirmed.page.getByRole('button', { name: 'Accept connection' }).click();
    await confirmed.page.getByText('My first update', { exact: true }).waitFor();
    const box = confirmed.page.getByPlaceholder('Add a comment...');
    await box.fill('So glad you shared this!'); await box.press('Enter');
    await confirmed.page.getByText('So glad you shared this!', { exact: true }).waitFor();
    assert.deepEqual(reply, { post_id: 'first', user_id: recipient, content: 'So glad you shared this!' });
    await confirmed.context.close();

    const google = await openRecipient();
    await google.page.goto(inviteUrl);
    await google.page.getByRole('button', { name: 'Join or log in' }).click();
    await google.page.getByText('Continue with Google', { exact: true }).click();
    await google.page.getByRole('button', { name: 'Accept connection' }).waitFor();
    assert.equal(googleReturn, inviteUrl);
    await google.page.getByRole('button', { name: 'Skip invitation' }).click();
    assert.equal(accepted, 1);
    await google.page.goto(inviteUrl);
    failFirstUpdate = true;
    emptyFeed = true;
    await google.page.getByRole('button', { name: 'Accept connection' }).click();
    await google.page.getByText('Couldn’t finish opening your invitation. Please try again.').waitFor();
    await google.page.getByRole('button', { name: 'Accept connection' }).click();
    await google.page.getByText(/Jamie hasn’t shared an update yet/).waitFor();
    await google.page.getByRole('button', { name: 'Continue to Pond' }).click();
    await google.page.getByTestId('welcome-card').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: sender creates a personal link, invite survives email confirmation in a fresh browser and Google callback, explicit acceptance opens the first update, recipient replies, skip leaves friendship untouched.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
