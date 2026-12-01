const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { execFileSync } = require('node:child_process');
const { installClock, installFixtures, launch, openAppearance, photoPost, setClock, url } = require('./fixtures/pond-visual.cjs');
const { getPondThemeState, SKY_CATALOGUE } = require('./load-theme.cjs');

const zone = 'America/Toronto';
process.env.TZ = zone;
const out = path.resolve(process.env.POND_RECORD_OUT || '.expo/qa/sky-recordings');
const captions = 76;
const sampleMs = 1000 / 15;
const tickMs = 85;
const time = (value, day = 21) => Date.parse('2026-06-' + day + 'T' + value + ':00-04:00');
const clockLabel = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const morning = time('05:46', 22);
const expectedPageColour = (date, fixedSky) =>
  'rgb(' + getPondThemeState(new Date(date), fixedSky).palette.page.slice(1).match(/../g)
    .map(channel => parseInt(channel, 16)).join(', ') + ')';
const dusk = expectedPageColour(time('12:00'), 'dusk-violet');
const morningHaze = expectedPageColour(morning);
assert.notEqual(dusk, morningHaze);
assert.notEqual(dusk, expectedPageColour(time('12:00')));
const following = page => page.getByRole('radio', { name: 'Follow the day', exact: true });
const feed = page => page.getByText('Share a moment', { exact: true });
const colour = page => page.locator('html').evaluate(html => getComputedStyle(html).backgroundColor);

async function encoder(browser, width, height) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setContent('<!doctype html><canvas id="video"></canvas>');
  await page.evaluate(({ width, height, captions }) => {
    const canvas = document.querySelector('canvas');
    canvas.width = Math.ceil(width / 16) * 16;
    canvas.height = Math.ceil((height + captions) / 16) * 16;
    const inset = (canvas.width - width) / 2;
    const paint = canvas.getContext('2d');
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const format = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8']
      .find(type => MediaRecorder.isTypeSupported(type));
    if (!format) throw new Error('Chromium has neither the MP4 nor the WebM encoder.');
    const recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 3_000_000 });
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const ended = new Promise((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: format }));
      recorder.onerror = event => reject(event.error);
    });
    const draw = async ({ screenshot, title, stamp, explanation }) => {
      const image = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + screenshot)).blob());
      paint.fillStyle = '#101824';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.drawImage(image, inset, 0, width, height);
      image.close();
      paint.fillStyle = '#c8d0df';
      paint.font = '600 14px system-ui';
      paint.fillText(title, inset + 15, height + 25);
      paint.textAlign = 'right';
      paint.fillText(stamp, inset + width - 15, height + 25);
      paint.textAlign = 'left';
      paint.fillStyle = '#fff';
      paint.font = '600 18px system-ui';
      paint.fillText(explanation, inset + 15, height + 54, width - 30);
      if (recorder.state === 'inactive') recorder.start();
      track.requestFrame();
    };
    const stop = async cueTimes => {
      recorder.stop();
      const blob = await ended;
      if (!blob.size) throw new Error(format + ' encoder returned no video frames.');
      track.stop();
      const file = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });

      const video = document.createElement('video');
      video.src = URL.createObjectURL(blob);
      const once = name => new Promise((resolve, reject) => {
        video.addEventListener(name, resolve, { once: true });
        video.addEventListener('error', () => reject(new Error(format + ' decode: ' + video.error.message)), { once: true });
      });
      await once('loadeddata');
      if (!Number.isFinite(video.duration)) {
        const seeking = once('seeked');
        video.currentTime = 1e6;
        await seeking;
      }
      if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error('Recording duration could not be decoded.');
      const sample = async time => {
        const seeking = once('seeked');
        video.currentTime = time;
        await seeking;
        paint.drawImage(video, 0, 0);
        return canvas.toDataURL('image/png').split(',')[1];
      };
      const images = [];
      const times = [0.17, 0.42, 0.65, 0.92].map(fraction => video.duration * fraction);
      for (const time of [...times, ...cueTimes]) images.push(await sample(time));
      URL.revokeObjectURL(video.src);
      return { file, format, width: video.videoWidth, height: video.videoHeight, duration: video.duration, images };
    };
    window.pondEncoder = { draw, stop };
  }, { width, height, captions });
  return { page, context };
}

const landing = {
  id: '01-landing-full-day', title: 'Pond landing', width: 1000, height: 650, signedIn: false,
  start: time('00:00'), end: time('00:00', 22), multiplier: 2400,
  expected: SKY_CATALOGUE.map(sky => sky.name),
  async ready(page) {
    await page.getByText('Take it slow', { exact: true }).waitFor();
  },
};

const phone = {
  id: '02-phone-feed-sunset', title: 'Pond phone feed', width: 390, height: 780, signedIn: true, photo: true,
  start: time('18:57'), end: time('20:49'), multiplier: 180,
  expected: ['Golden Hour', 'Sunset Fire', 'Dusk Violet'],
  async ready(page) {
    await feed(page).waitFor();
    await page.getByText(photoPost.content, { exact: true }).waitFor();
    const photo = page.getByLabel('Post photo', { exact: true });
    await photo.waitFor();
    await photo.locator('img').evaluate(image => image.decode());
    const { y, height } = await photo.boundingBox();
    const reveal = Math.max(0, y + height - page.viewportSize().height + 38);
    await page.getByTestId('feed-timeline').evaluate((timeline, offset) => { timeline.scrollTop += offset; }, reveal);
    await page.waitForFunction(content => {
      const text = [...document.querySelectorAll('[data-testid="feed-timeline"] *')]
        .find(element => element.childElementCount === 0 && element.textContent === content);
      const photo = document.querySelector('[aria-label="Post photo"]');
      return [text, photo].every(element => {
        if (!element) return false;
        const { top, bottom, height } = element.getBoundingClientRect();
        return height > 0 && top >= 0 && bottom <= innerHeight;
      });
    }, photoPost.content, { timeout: 8000 });
  },
};

const phoneUiCues = ['Empty draft · Post disabled', 'Written draft · Post enabled', 'Profile dialog'];
const phoneUi = {
  ...phone, id: '04-phone-ui-day-to-night', title: 'Simulated Toronto time', height: 844,
  start: time('12:00'), end: time('23:32'), multiplier: 2100,
  expected: ['High Noon', 'Afternoon Gold', 'Golden Hour', 'Sunset Fire', 'Dusk Violet', 'Midnight'],
  async perform(page, status) {
    const sunset = time('19:54');
    const button = name => page.getByRole('button', { name, exact: true });
    const advance = async (from, to) => {
      status.event = '';
      status.multiplier = this.multiplier;
      await setClock(page, from, this.multiplier);
      await wait((to - from) / this.multiplier);
      await setClock(page, to);
      status.multiplier = 0;
    };

    await wait(1600);
    await advance(this.start, sunset);
    await wait(1500);
    status.event = 'Open the composer';
    await button('Start a post').tap();
    const editor = page.getByRole('textbox', { name: 'Your post' });
    await editor.waitFor();
    await page.keyboard.press('Tab');
    await editor.focus();
    const post = button('Post');
    assert.ok(await post.isDisabled(), 'The empty composer can submit.');
    status.event = phoneUiCues[0];
    await wait(1350);
    await editor.fill('The evening light is changing.');
    await post.tap({ trial: true });
    status.event = phoneUiCues[1];
    await wait(1700);
    await button('Save for later').tap();

    const saved = page.getByRole('button', { name: /Saved for another moment.*Dismiss notification/ });
    await saved.tap();
    status.event = 'Open the profile dialog';
    await button('My profile').tap();
    const profile = page.getByTestId('mini-profile');
    await profile.getByText('Alex Reed', { exact: true }).waitFor();
    status.event = phoneUiCues[2];
    await wait(1800);
    await profile.getByLabel('Close mini profile', { exact: true }).tap();
    await this.ready(page);
    await advance(sunset, this.end);
    await wait(2200);
  },
};

const pinned = {
  id: '03-pinned-dusk-violet', title: 'Pond sky settings', width: 820, height: 780, signedIn: true,
  start: time('12:00'), end: morning, multiplier: 7200,
  expected: ['High Noon', 'Dusk Violet', 'Morning Haze'],
  async ready(page) {
    await openAppearance(page);
    await following(page).locator('xpath=ancestor::label').scrollIntoViewIfNeeded();
  },
  async perform(page, status) {
    status.multiplier = 0;
    status.event = 'Choose Dusk Violet at noon';
    await wait(1_600);
    await page.getByRole('radio', { name: 'Dusk Violet', exact: true }).click();
    assert.equal(await colour(page), dusk);
    status.event = 'Dusk Violet pinned';
    await wait(2_100);
    status.multiplier = this.multiplier;
    status.event = 'Advance to the next morning';
    await setClock(page, this.start, this.multiplier);
    await wait((this.end - this.start) / this.multiplier);
    await setClock(page, this.end);
    status.multiplier = 0;
    assert.equal(await colour(page), dusk);
    status.event = 'Reload with Dusk Violet pinned';
    await wait(1_600);
    await page.reload();
    await feed(page).waitFor();
    assert.equal(await colour(page), dusk);
    await wait(2_100);
    await openAppearance(page);
    assert.equal(await page.getByRole('radio', { name: 'Dusk Violet', exact: true }).isChecked(), true);
    await following(page).locator('xpath=ancestor::label').scrollIntoViewIfNeeded();
    status.event = 'Return to Follow the day';
    await wait(1_600);
    await following(page).click();
    assert.equal(await colour(page), morningHaze);
    status.event = 'Morning Haze follows the clock';
    await wait(3_400);
  },
};

async function record(browser, clip) {
  const { width, height } = clip;
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, timezoneId: zone, serviceWorkers: 'block',
    reducedMotion: 'reduce', hasTouch: width === 390, isMobile: width === 390,
  });
  try {
    await installClock(context, clip.start, tickMs);
    await installFixtures(context, clip.signedIn, { appearance: null, photo: clip.photo });
    const app = await context.newPage();
    await app.goto(url);
    await clip.ready(app);
    await app.evaluate(() => document.fonts.ready.then(() => undefined));
    const capture = await context.newCDPSession(app);
    const { page: output, context: outputContext } = await encoder(browser, width, height);
    try {
      await app.bringToFront();
      const status = { running: true, multiplier: 0, event: '' };
      const seen = new Map();
      const cues = new Map();
      let firstFrame;
      const renderedColours = new Set();
      let frames = 0;
      let interrupted = 0;
      const start = performance.now();
      const render = async () => {
        while (status.running) {
          const started = performance.now();
          let sample;
          try {
            const { result } = await capture.send('Runtime.evaluate', {
              expression: `(() => ({
                at: Date.now(), lighting: JSON.parse(localStorage.getItem('pond.appearance.v1') || '{}').lighting,
                colour: getComputedStyle(document.documentElement).backgroundColor,
                hasPhoto: (() => {
                  const timeline = document.querySelector('[data-testid="feed-timeline"]');
                  const box = timeline?.querySelector('[aria-label="Post photo"]')?.getBoundingClientRect();
                  return box && box.bottom > timeline.getBoundingClientRect().top && box.top < innerHeight;
                })()
              }))()`,
              returnByValue: true,
            });
            if (!result.value) throw new Error('Clock read interrupted');
            const { data: screenshot } = await capture.send('Page.captureScreenshot', {
              format: 'jpeg', quality: 88, captureBeyondViewport: false,
            });
            sample = { ...result.value, screenshot };
          } catch (error) {
            if (clip !== pinned || status.event !== 'Reload with Dusk Violet pinned') throw error;
            interrupted++;
          }
          if (sample) {
            if (clip.photo && !status.event) assert.ok(sample.hasPhoto, 'The phone feed lost its visible fixture photo during capture.');
            const at = new Date(sample.at);
            const sky = getPondThemeState(at, sample.lighting).sky;
            const name = sky.current.name;
            if (!seen.has(name)) seen.set(name, at.toISOString());
            renderedColours.add(sample.colour);
            const event = status.event;
            const explanation = event ||
              (name === sky.next.name || sky.progress < 0.02 ? name : name + ' → ' + sky.next.name);
            const speed = status.multiplier ? status.multiplier.toLocaleString('en-CA') + '×' : 'held';
            await output.evaluate(frame => window.pondEncoder.draw(frame), {
              screenshot: sample.screenshot, title: clip.title, stamp: clockLabel.format(at) + ' · ' + speed, explanation,
            });
            firstFrame ??= performance.now();
            if (clip === phoneUi && phoneUiCues.includes(event) && !cues.has(event)) {
              cues.set(event, (performance.now() - firstFrame) / 1000 + 0.5);
            }
            frames++;
          }
          await wait(Math.max(0, sampleMs - (performance.now() - started)));
        }
      };
      const rendering = render();
      rendering.catch(() => {});
      try {
        if (clip.perform) await clip.perform(app, status);
        else {
          await wait(750);
          status.multiplier = clip.multiplier;
          await setClock(app, clip.start, clip.multiplier);
          await wait((clip.end - clip.start) / clip.multiplier);
          await setClock(app, clip.end);
          status.multiplier = 0;
          await wait(1300);
        }
      } finally {
        status.running = false;
        await rendering;
      }
      assert.ok(frames >= 140, 'recorded only ' + frames + ' app frames');
      for (const name of clip.expected) assert.ok(seen.has(name), 'recording missed ' + name);
      assert.ok(renderedColours.size >= (clip === pinned ? 3 : 15), 'recording missed actual canvas colour changes');
      if (clip === phoneUi) {
        for (const cue of phoneUiCues) assert.ok(cues.has(cue), 'recording missed ' + cue);
      }
      const video = await output.evaluate(times => Promise.race([
        window.pondEncoder.stop(times), new Promise((resolve, reject) => setTimeout(() => reject(new Error('Decode timed out')), 15000)),
      ]), [...cues.values()]);
      assert.equal(video.width, Math.ceil(width / 16) * 16);
      assert.equal(video.height, Math.ceil((height + captions) / 16) * 16);
      const ext = video.format.startsWith('video/mp4') ? '.mp4' : '.webm';
      const filename = clip.id + ext;
      await fs.writeFile(path.join(out, filename), Buffer.from(video.file, 'base64'));
      const stills = [...video.images.entries()].map(([index, image]) => {
        const still = clip.id + '-frame-' + (index + 1) + '.png';
        return fs.writeFile(path.join(out, still), Buffer.from(image, 'base64'));
      });
      await Promise.all(stills);
      const result = {
        file: filename, format: video.format, size: [video.width, video.height], appSize: [width, height],
        duration: Number(video.duration.toFixed(2)), elapsed: Number(((performance.now() - start) / 1000).toFixed(2)),
        simulatedStart: new Date(clip.start).toISOString(), simulatedEnd: new Date(clip.end).toISOString(),
        acceleration: clip.multiplier, fixtureTimerMs: tickMs, captureTargetFps: 15,
        appFrames: frames, redrawsInterruptedByReload: interrupted, distinctCanvasColours: renderedColours.size,
        firstSeen: Object.fromEntries(seen), cues: Object.fromEntries(cues),
      };
      console.log(JSON.stringify(result));
      return result;
    } finally {
      await outputContext.close();
    }
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const selected = process.argv.slice(2);
  const scenarios = [landing, phone, pinned, phoneUi];
  const clips = selected.length ? selected.map(id => scenarios.find(clip => clip.id === id)) : scenarios;
  assert.ok(clips.every(Boolean) && new Set(clips).size === clips.length, 'Unknown or duplicate recording requested');
  const browser = await launch();
  const deadline = setTimeout(() => void browser.close(), 180_000);
  try {
    const results = [];
    for (const clip of clips) results.push(await record(browser, clip));
    const meta = {
      revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      browser: browser.version(), timezone: zone, recordedAt: new Date().toISOString(), clips: results,
    };
    await fs.writeFile(path.join(out, 'recordings.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log('PASS recorded and decoded ' + results.length + ' local Pond clip(s) in ' + out);
  } finally {
    clearTimeout(deadline);
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
