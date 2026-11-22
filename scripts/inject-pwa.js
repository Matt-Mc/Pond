#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const { name, description } = require('../app.json').expo.web;
const dist = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));
const original = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const root = '<div id="root"></div>';
if (!original.includes(root)) throw new Error('Expected the empty Expo root in the exported HTML.');

const serviceWorker = `
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
          .then(registration => setInterval(() => registration.update(), 60 * 60 * 1000))
          .catch(error => console.error('Service worker registration failed', error));
      });
    }
  </script>`;
const shell = original.replace('</head>', serviceWorker + '\n</head>');

// Deep links boot the same application without advertising an invitation or an auth form in search.
const app = shell.replace(/<title>.*?<\/title>/, '<title>Pond</title>')
  .replace('</head>', '<meta name="robots" content="noindex">\n</head>')
  .replace(root, root + '<noscript>Enable JavaScript to use your Pond account.</noscript>');
fs.writeFileSync(path.join(dist, 'app.html'), app);

const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const home = 'https://pondsocial.ca/';
const searchTags = `
  <link rel="canonical" href="${home}">
  <link rel="stylesheet" href="/public-pages.css">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Pond">
  <meta property="og:title" content="${escapeHtml(name)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${home}">
  <meta property="og:image" content="${home}icon-512.png">
  <meta name="twitter:card" content="summary">
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebSite', name: 'Pond', url: home,
  })}</script>`;

// Decide before the first paint. The public introduction also works if the bundle fails.
const startup = `
  <style>
    #pond-entry { position: fixed; inset: 0; z-index: 1; overflow: auto; background: #fff9f1; }
    #pond-entry .pond-public { min-height: 100%; }
    #pond-entry [role="status"] { display: none; }
    .pond-starting #pond-entry .pond-public { display: none; }
    .pond-starting #pond-entry { display: grid; place-items: center; background: rgb(var(--pond-page, 255 249 241)); }
    .pond-starting #pond-entry [role="status"] { display: block; font: 700 2rem system-ui, sans-serif; letter-spacing: -.08em; color: rgb(var(--pond-text, 38 61 48)); animation: pond-wordmark 0s 350ms backwards; }
    @keyframes pond-wordmark { from { visibility: hidden; } to { visibility: visible; } }
    @media (prefers-color-scheme: dark) {
      .pond-starting #pond-entry { background: rgb(var(--pond-page, 14 35 54)); }
      .pond-starting #pond-entry [role="status"] { color: rgb(var(--pond-text, 234 241 235)); }
    }
  </style>
  <script>
    document.documentElement.classList.add('pond-starting');
    window.addEventListener('error', function restoreIntro(event) {
      const source = event.target instanceof HTMLScriptElement ? event.target.src : event.filename;
      if (source && source.startsWith(location.origin + '/_expo/static/js/')) {
        document.documentElement.classList.remove('pond-starting');
        window.removeEventListener('error', restoreIntro, true);
      }
    }, true);
  </script>`;
const landing = `<div id="pond-entry">
  <div role="status" aria-label="Loading Pond">pond.</div>
  <div class="pond-public">
  <header><span class="pond-mark">pond.</span><a href="/login">Log in</a></header>
  <main>
    <h1>Take it slow. Stay close.</h1>
    <p class="intro">${escapeHtml(description)}</p>
    <a class="pond-action" href="/signup">Create an account</a>
    <p><a href="/slow-social-media.html">What is slow social media?</a></p>
  </main>
</div></div>${root}`;
fs.writeFileSync(path.join(dist, 'index.html'), shell
  .replace('</head>', searchTags + startup + '\n</head>')
  .replace(root, landing));
