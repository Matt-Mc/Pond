# PWA Detection Utility

This document explains how to detect if users are accessing Pond through the installed PWA vs. a regular browser.

## The Problem

When users install your PWA to their home screen, you may want to:
- Hide the install prompt (obviously!)
- Show/hide certain features
- Adjust UI elements
- Track analytics differently
- Display different messaging

## The Solution

We provide a custom hook `usePWADetection()` that detects PWA mode across all browsers.

## Usage

### Basic Example

```tsx
import { usePWADetection } from '../lib/usePWADetection';

function MyComponent() {
  const { isPWA } = usePWADetection();

  return (
    <View>
      {isPWA ? (
        <Text>Thanks for installing Pond! 🌊</Text>
      ) : (
        <Text>You're browsing Pond on the web</Text>
      )}
    </View>
  );
}
```

### Full Status Information

```tsx
import { usePWADetection } from '../lib/usePWADetection';

function MyComponent() {
  const { isPWA, isStandalone, isIOSStandalone, displayMode } = usePWADetection();

  console.log({
    isPWA,              // true if running as installed PWA
    isStandalone,       // true on Chrome/Edge/Firefox PWA
    isIOSStandalone,    // true on iOS Safari PWA
    displayMode,        // 'standalone' | 'browser' | 'minimal-ui' | 'fullscreen'
  });

  return <View>{/* Your component */}</View>;
}
```

### Conditional Features

```tsx
import { usePWADetection } from '../lib/usePWADetection';

function FeedScreen() {
  const { isPWA, displayMode } = usePWADetection();

  return (
    <View>
      <FeedHeader />

      {/* Show install banner only in browser mode */}
      {!isPWA && displayMode === 'browser' && (
        <InstallBanner />
      )}

      {/* Different padding for standalone mode (no browser chrome) */}
      <View className={isPWA ? 'pt-4' : 'pt-0'}>
        <FeedContent />
      </View>

      {/* PWA-specific features */}
      {isPWA && (
        <OfflineIndicator />
      )}
    </View>
  );
}
```

### Non-React Usage

For use outside React components:

```typescript
import { isPWA } from '../lib/usePWADetection';

// In a utility function
function trackPageView(page: string) {
  analytics.track('page_view', {
    page,
    is_pwa: isPWA(),
    timestamp: Date.now(),
  });
}

// In an event handler
if (isPWA()) {
  console.log('User is using the installed app!');
}
```

## How It Works

The utility checks multiple indicators to ensure compatibility across browsers:

### 1. **Standard Method** (Chrome, Edge, Firefox)
```javascript
window.matchMedia('(display-mode: standalone)').matches
```

### 2. **iOS Safari Method**
```javascript
window.navigator.standalone === true
```

### 3. **Display Mode Detection**
Detects the actual display mode:
- `standalone` - Full PWA experience (no browser UI)
- `browser` - Regular browser tab
- `minimal-ui` - Minimal browser UI shown
- `fullscreen` - Full screen mode

## Return Values

### `usePWADetection()` Hook

Returns a `PWAStatus` object:

```typescript
interface PWAStatus {
  isPWA: boolean;              // Combined check - true if PWA
  isStandalone: boolean;       // true for standard PWA
  isIOSStandalone: boolean;    // true for iOS Safari PWA
  displayMode: 'browser' | 'standalone' | 'minimal-ui' | 'fullscreen' | 'unknown';
}
```

### `isPWA()` Function

Returns a simple `boolean`:
- `true` - Running as installed PWA
- `false` - Running in browser

## Browser Support

| Browser | Method Used | Support |
|---------|-------------|---------|
| Chrome (Desktop/Android) | `display-mode: standalone` | ✅ Full |
| Edge (Desktop/Android) | `display-mode: standalone` | ✅ Full |
| Firefox (Desktop/Android) | `display-mode: standalone` | ✅ Full |
| Safari (iOS) | `navigator.standalone` | ✅ Full |
| Safari (macOS) | `display-mode: standalone` | ✅ Full |
| Samsung Internet | `display-mode: standalone` | ✅ Full |

## Current Implementation

The `InstallPWA` component already uses this hook to prevent showing the install prompt when running as a PWA:

```tsx
// src/components/InstallPWA.tsx
export default function InstallPWA() {
  const { isPWA } = usePWADetection();

  useEffect(() => {
    // Never show install prompt if already running as installed PWA
    if (isPWA) {
      return;
    }

    // ... rest of install prompt logic
  }, [isPWA]);
}
```

## Real-World Examples

### Show Different Navigation

```tsx
function AppNavigation() {
  const { isPWA } = usePWADetection();

  return (
    <View>
      {isPWA ? (
        // PWA has no browser back button, show in-app back
        <TouchableOpacity onPress={handleBack}>
          <Text>← Back</Text>
        </TouchableOpacity>
      ) : (
        // Browser has back button, no need to show it
        null
      )}
    </View>
  );
}
```

### Analytics Tracking

```tsx
function usePageTracking(pageName: string) {
  const { isPWA, displayMode } = usePWADetection();

  useEffect(() => {
    trackEvent('page_view', {
      page: pageName,
      is_pwa: isPWA,
      display_mode: displayMode,
      platform: Platform.OS,
    });
  }, [pageName, isPWA, displayMode]);
}
```

### Conditional Styling

```tsx
function Header() {
  const { isPWA, displayMode } = usePWADetection();

  // Different padding for PWA (no browser chrome)
  const headerClass = isPWA
    ? 'pt-safe-area-top px-4 pb-2'  // Extra top padding for notch
    : 'px-4 pb-2';

  return (
    <View className={headerClass}>
      <Text>Pond</Text>
    </View>
  );
}
```

### Feature Gating

```tsx
function SettingsScreen() {
  const { isPWA } = usePWADetection();

  return (
    <View>
      <SettingsList />

      {/* Only show "Add to Home Screen" tutorial if not PWA */}
      {!isPWA && (
        <InstallInstructions />
      )}

      {/* Show PWA-specific settings */}
      {isPWA && (
        <PWASettings>
          <Setting label="Clear Cache" />
          <Setting label="Update App" />
        </PWASettings>
      )}
    </View>
  );
}
```

## Debugging

The hook logs to console when PWA mode is detected:

```
🌊 Pond is running as installed PWA {
  displayMode: 'standalone',
  isStandalone: true,
  isIOSStandalone: false
}
```

You can also check in browser DevTools:

### Chrome/Edge DevTools
1. Open DevTools (F12)
2. Console tab
3. Run: `window.matchMedia('(display-mode: standalone)').matches`
4. Should return `true` if PWA, `false` if browser

### Safari DevTools (iOS)
1. Enable Web Inspector
2. Connect to device
3. Console tab
4. Run: `window.navigator.standalone`
5. Should return `true` if PWA

## Testing

### Test in Browser Mode
1. Visit your site in a regular browser tab
2. `isPWA` should be `false`
3. `displayMode` should be `'browser'`

### Test in PWA Mode
1. Install the PWA to home screen
2. Open from home screen
3. `isPWA` should be `true`
4. `displayMode` should be `'standalone'`

## Best Practices

### ✅ Do
- Use the hook to enhance UX for PWA users
- Hide browser-specific UI in PWA mode
- Track PWA vs browser usage separately
- Show install prompts only in browser mode

### ❌ Don't
- Block features for browser users
- Show install prompts in PWA mode
- Rely solely on this for security (always validate server-side)
- Make assumptions about capabilities based on mode

## Common Pitfalls

### Issue: Hook always returns false in development
**Solution**: PWA detection only works over HTTPS or localhost. Use `npm run web` on localhost.

### Issue: Returns false even when installed
**Solution**: Ensure you're opening from the home screen icon, not from the browser.

### Issue: Different results on iOS
**Solution**: iOS uses `navigator.standalone`. The hook handles this automatically.

## Future Enhancements

Potential additions:
- [ ] Detect if app is being added to home screen
- [ ] Track installation events
- [ ] Detect if running in browser tab from installed PWA
- [ ] Provide install status polling

---

**File Location**: `/src/lib/usePWADetection.ts`
**Component Example**: `/src/components/InstallPWA.tsx`
