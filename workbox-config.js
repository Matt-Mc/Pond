module.exports = {
  globDirectory: 'dist/',
  globPatterns: [
    '**/*.{html,js,css,png,jpg,jpeg,svg,json,woff2,woff,ttf}',
    'offline.html'
  ],
  globIgnores: [
    'node_modules/**/*',
    '**/*.map',
    '**/sw.js',
    '**/workbox-*.js'
  ],
  swDest: 'dist/sw.js',
  clientsClaim: true,
  skipWaiting: true,
  sourcemap: false,
  importScripts: ['privacy-cache-cleanup.js'],

  // Public documents are served by the precache. Only app URLs use the shell.
  navigateFallback: '/app.html',
  navigateFallbackAllowlist: [
    /^\/(?:login|signup|[1-5]|invite(?:\/[^?]*)?)\/?(?:\?|$)/
  ],

  // Runtime caching strategies
  runtimeCaching: [
    {
      // Authenticated responses and uploaded media must never enter shared caches.
      urlPattern: ({ url }) => url.hostname.endsWith('.supabase.co'),
      handler: 'NetworkOnly',
    },
    {
      // Cache images with a Cache First strategy
      urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/.test(url.pathname),
      handler: 'CacheFirst',
      options: {
        cacheName: 'pond-images',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },
    {
      // Cache Google Fonts stylesheets
      urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'pond-google-fonts-stylesheets',
      },
    },
    {
      // Cache Google Fonts webfonts
      urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/,
      handler: 'CacheFirst',
      options: {
        cacheName: 'pond-google-fonts-webfonts',
        expiration: {
          maxEntries: 30,
          maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },
    {
      // Cache JS and CSS files
      urlPattern: /\.(?:js|css)$/,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'pond-static-resources',
        expiration: {
          maxEntries: 60,
          maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
        },
      },
    },
  ],

  // Maximum file size to precache (5MB)
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
};
