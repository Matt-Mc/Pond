# Progressive Web App (PWA) Features

Pond is now a fully functional Progressive Web App, providing an app-like experience on web browsers with offline capabilities, installability, and optimized performance.

## Features

### 1. **Installability**
- Users can install Pond directly to their device's home screen
- Works on Android, iOS (Safari), and desktop browsers (Chrome, Edge, etc.)
- **Smart install prompt behavior**:
  - Appears automatically after 3 seconds on first visit
  - Only shows **once per session** (won't reappear on login/logout)
  - Three user options:
    - **Install**: Installs the app immediately
    - **Not Now**: Dismisses for 7 days
    - **Don't show again**: Dismisses for 1 year

### 2. **Offline Support**
- Service worker caches essential app resources
- Works offline with previously loaded content
- Custom offline fallback page with auto-retry functionality
- Automatic synchronization when connection is restored

### 3. **Optimized Caching Strategies**

#### Precaching
All critical app resources are cached during installation:
- HTML, CSS, and JavaScript bundles
- App icons and favicon
- Offline fallback page
- Web manifest

#### Runtime Caching

**Images** (Cache First)
- Strategy: Serve from cache, fallback to network
- Max entries: 100 images
- Max age: 30 days
- Applies to: PNG, JPG, JPEG, SVG, GIF, WebP, ICO

**Supabase API** (Network First)
- Strategy: Network first with 10s timeout, fallback to cache
- Max entries: 50 requests
- Max age: 5 minutes
- Ensures fresh data when online

**Static Resources** (Stale While Revalidate)
- Strategy: Serve from cache while fetching updates
- Max entries: 60 files
- Max age: 7 days
- Applies to: JS and CSS files

**Google Fonts** (Optimized)
- Stylesheets: Stale While Revalidate
- Webfonts: Cache First (1 year expiration)

### 4. **App Manifest**
Located at `/public/manifest.json`, includes:
- App name and description
- Icons (192x192 and 512x512)
- Theme color: `#3b82f6` (blue)
- Background color: `#ffffff` (white)
- Display mode: Standalone (full-screen app experience)
- Orientation: Portrait
- Start URL: `/`

### 5. **iOS Support**
- Apple Touch Icon for home screen
- Web app capable meta tags
- Status bar styling
- Custom app title

## Build Process

### Building the PWA

```bash
npm run build
# or
npm run build:pwa
```

This command:
1. Exports the Expo web app to `/dist`
2. Injects PWA meta tags and service worker registration
3. Generates the service worker with Workbox
4. Precaches all static assets

### Build Output

The build creates:
- `/dist/index.html` - Main entry point with PWA tags
- `/dist/sw.js` - Service worker
- `/dist/manifest.json` - Web app manifest
- `/dist/offline.html` - Offline fallback page
- `/dist/icon-*.png` - App icons
- `/dist/_expo/` - Bundled JavaScript and CSS

## Files and Configuration

### Core PWA Files

1. **`/public/manifest.json`**
   - Web app manifest with metadata and icons
   - Configures how the app appears when installed

2. **`/public/offline.html`**
   - Custom offline fallback page
   - Auto-retry when connection restored
   - Beautiful gradient design with helpful tips

3. **`/workbox-config.js`**
   - Workbox configuration for service worker generation
   - Defines caching strategies and runtime caching rules
   - Configures precaching patterns and exclusions

4. **`/scripts/inject-pwa.js`**
   - Post-build script to inject PWA tags
   - Adds manifest link and service worker registration
   - Injects iOS-specific meta tags

5. **`/src/components/InstallPWA.tsx`**
   - React component for install prompt
   - Manages install event and user dismissal
   - Remembers dismissal for 7 days via localStorage
   - Automatically hidden when running as installed PWA

6. **`/src/lib/usePWADetection.ts`**
   - Custom React hook for PWA detection
   - Detects if app is running as installed PWA
   - Cross-browser compatible (Chrome, Safari, Firefox, Edge)
   - Can be used anywhere in the app to conditionally render features
   - See `PWA-DETECTION.md` for detailed usage examples

### Configuration Files

**`app.json`** - Expo configuration
```json
{
  "expo": {
    "web": {
      "favicon": "./assets/favicon.png",
      "bundler": "metro",
      "name": "Pond - Slow Social Media",
      "shortName": "Pond",
      "description": "...",
      "themeColor": "#3b82f6",
      "backgroundColor": "#ffffff",
      "display": "standalone",
      "orientation": "portrait"
    }
  }
}
```

**`vercel.json`** - Deployment configuration
- Headers for service worker and manifest
- Routes to serve static assets correctly
- Security headers (XSS, frame options, etc.)

## Usage

### Installing the App

**Desktop (Chrome/Edge):**
1. Visit the Pond website
2. Click the install icon in the address bar
3. Or wait for the automatic install prompt
4. Click "Install" to add to desktop

**Android (Chrome):**
1. Visit the Pond website
2. Tap "Add to Home Screen" from browser menu
3. Or use the automatic install prompt
4. App icon appears on home screen

**iOS (Safari):**
1. Visit the Pond website
2. Tap the Share button
3. Select "Add to Home Screen"
4. Confirm to install

### Testing Offline Mode

1. Open the installed PWA or web app
2. Browse some posts (they get cached)
3. Turn off network connection
4. App continues to work with cached content
5. Offline page shown for uncached routes
6. Turn network back on - app auto-syncs

## Development

### Local Development

The service worker only activates in production builds. For development:

```bash
npm run web  # Development server (no service worker)
```

### Testing PWA Locally

1. Build the production version:
   ```bash
   npm run build
   ```

2. Serve the `dist` folder with a static server:
   ```bash
   npx serve dist
   ```

3. Open in browser and test:
   - Install functionality
   - Offline mode
   - Caching behavior

### PWA Checklist

Use browser DevTools to audit:
- **Application tab**: Check service worker status
- **Lighthouse**: Run PWA audit
- **Network tab**: Verify caching (throttle to Offline)
- **Manifest**: Verify manifest loads correctly

## Performance

### Cache Limits

- **Images**: 100 entries, 30 days
- **API responses**: 50 entries, 5 minutes
- **Static resources**: 60 entries, 7 days
- **Google Fonts**: 30 entries, 1 year
- **Max file size**: 5 MB per file

### Service Worker Updates

- Checks for updates every hour
- Updates applied on next app restart
- Users notified of new version via console

### Optimizations

1. **Precaching**: Critical assets cached during install
2. **Code splitting**: Expo Metro bundles optimized
3. **Lazy loading**: Images loaded on demand
4. **Compression**: Gzip enabled via Vercel
5. **CDN**: Vercel edge network for fast delivery

## Browser Support

### Fully Supported
- Chrome/Edge 90+ (Desktop & Mobile)
- Safari 14+ (macOS & iOS)
- Firefox 88+ (Desktop & Mobile)
- Samsung Internet 14+

### Partial Support
- Safari 11-13 (no service worker)
- Older browsers (gracefully degrades)

## Troubleshooting

### Service Worker Not Registering

1. Ensure HTTPS (or localhost for testing)
2. Check console for errors
3. Verify `/sw.js` is accessible
4. Clear browser cache and rebuild

### Install Prompt Not Showing

1. App must be served over HTTPS
2. Manifest must be valid (check DevTools)
3. User may have previously dismissed
4. Some browsers don't support install prompts

### Offline Mode Not Working

1. Visit pages while online first (to cache)
2. Check service worker is active (DevTools)
3. Verify caching strategies in `/workbox-config.js`
4. Clear cache and rebuild if needed

### Icons Not Loading

1. Ensure icons exist in `/public/` directory
2. Check paths in `manifest.json`
3. Rebuild to copy icons to `/dist/`
4. Verify correct sizes (192x192, 512x512)

## Deployment

### Vercel (Recommended)

1. Push to Git repository
2. Connect to Vercel
3. Deploy automatically on push
4. PWA features work out of the box

### Other Platforms

Ensure your host:
- Serves over HTTPS
- Supports service workers
- Serves manifest with correct MIME type
- Allows service worker scope `/`

## Monitoring

### Analytics

Track PWA-specific events:
- Install events
- Offline usage
- Cache hit rates
- Update notifications

### Metrics to Monitor

- Time to first paint
- Time to interactive
- Cache storage usage
- Service worker errors
- Install conversion rate

## Future Enhancements

Potential improvements:
- [ ] Background sync for posting while offline
- [ ] Push notifications
- [ ] Periodic background sync
- [ ] Web Share API integration
- [ ] File handling for images
- [ ] Shortcuts in manifest
- [ ] Screenshots for app stores

## Resources

- [Workbox Documentation](https://developers.google.com/web/tools/workbox)
- [Web App Manifest](https://web.dev/add-manifest/)
- [Service Workers](https://web.dev/service-workers-cache-storage/)
- [PWA Checklist](https://web.dev/pwa-checklist/)
- [Expo Web](https://docs.expo.dev/workflow/web/)

---

**Note**: This PWA implementation follows best practices and is optimized for the Pond social media platform. The caching strategies are specifically tuned for the app's architecture and usage patterns.
