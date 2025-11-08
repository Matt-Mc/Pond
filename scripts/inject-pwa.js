#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, '..', 'dist', 'index.html');

// Read the generated index.html
let html = fs.readFileSync(indexPath, 'utf-8');

// PWA tags to inject
const pwaMetaTags = `
  <meta name="theme-color" content="#3b82f6" />
  <meta name="description" content="A slow social media platform focused on meaningful connections and thoughtful content" />

  <!-- PWA Manifest -->
  <link rel="manifest" href="/manifest.json" />

  <!-- Apple Touch Icon -->
  <link rel="apple-touch-icon" href="/icon-192.png" />

  <!-- iOS Meta Tags -->
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="Pond" />`;

const serviceWorkerScript = `
  <!-- Service Worker Registration -->
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then(registration => {
            console.log('Service Worker registered with scope:', registration.scope);

            // Check for updates periodically
            setInterval(() => {
              registration.update();
            }, 60 * 60 * 1000); // Check every hour
          })
          .catch(error => {
            console.error('Service Worker registration failed:', error);
          });
      });
    }
  </script>`;

// Inject PWA meta tags after the viewport meta tag
html = html.replace(
  /(<meta name="viewport"[^>]*>)/,
  `$1${pwaMetaTags}`
);

// Inject service worker script before closing </head>
html = html.replace(
  '</head>',
  `${serviceWorkerScript}\n  </head>`
);

// Write the modified HTML back
fs.writeFileSync(indexPath, html, 'utf-8');

console.log('✓ PWA tags injected into index.html');
