# Visual refinement verification

## What changed

Pond keeps its frog, typography, rounded cards, navigation positions, and chronological feed. A shared illustrated scene now adds water, shoreline, reeds, lily pads, reflected light, and nighttime fireflies. Landing/login use the fullest scene; reading screens and utility pages use quieter variants.

Settings → Appearance offers Automatic / Day / Dawn / Dusk / Night lighting and Full / Gentle / Still atmosphere. Preferences are device-local. Reduced motion overrides decoration; hidden tabs and inactive screens stop ambient movement. The theme includes readable action labels, focus, danger, overlay, and scenery colours.

The pass also improves touch targets, post action visibility, forms, profiles, reactions, dialogs, toasts, list errors, feed retry/pagination, and PWA/offline presentation. Toast context no longer causes incidental refetches. The service worker now caches exported fonts; direct font imports avoid shipping unused weights.

## Checks

- Baseline and final TypeScript checks passed.
- Four automated appearance tests passed, including 1,440 automatic-lighting samples across five seasonal dates and all four presets.
- Browser fixture checks passed at 360, 390, 768, 1280, and 1440px, with enlarged layout and a short mobile login viewport.
- Browser checks exercise login validation, feed rendering, pointer response, tab visibility, failed pagination retry, notification/friend list failure recovery, profile activity, friends, requests, invites, all appearance controls, persistence, device-local writes, and system reduced motion.
- Production web export, PWA metadata injection, and service worker generation passed.
- Chromium reported no installability errors; fresh offline reload and the offline page passed.
- Android and iOS Hermes exports passed. Native device/emulator interaction and Safari-specific behaviour still need device testing.
- Signed-in screenshots and requests use synthetic local fixtures. Real OAuth, uploads, publishing, account changes, and friendship mutations need a configured backend/test account; these were not exercised against live services.
- No production deployment or database migration was performed.

## Reproduce

Use Node 20.19+ and install the locked dependencies with `npm ci`.

```
npm run typecheck
npm run test:appearance
npx playwright install chromium
```

For isolated browser checks, build with the fixture backend values (PowerShell):

```powershell
$env:EXPO_PUBLIC_SUPABASE_URL = 'https://pond-preview.supabase.co'
$env:EXPO_PUBLIC_SUPABASE_ANON_KEY = 'preview-only'
npm run build
node scripts/serve-preview.cjs dist 8082
```

In another terminal:

```
npm run qa:visual
npm run qa:pwa
```

The visual runner intercepts the fixture endpoint locally. It does not add a preview login or auth bypass to Pond. Build again with your normal backend configuration for real account use.

Optional environment overrides: `POND_PREVIEW_URL` (localhost only), `POND_CHROME` (an installed Chromium browser executable), and `POND_PLAYWRIGHT_PATH` (an existing Playwright package). Screenshots are written to `.expo/qa`; generated artifacts and isolated browser profiles are git-ignored.

## Implementation notes

- `PondScreen` owns screen focus and scroll position; `PondScrollView` feeds a shared value to the scene without React renders per scroll event.
- `PondScene` uses three SVG layers. Hero scroll movement is bounded to 48px, content to 20px, and touch movement is halved.
- The theme updates at a 30-second cadence instead of rerendering all consumers on every animation frame. Intermediate solar colours receive the same readability checks as presets.
- Appearance storage validates old/corrupt values and serializes writes. Storage failures leave the chosen appearance usable and show a persistence message.
- `getNotifications` now rejects fetch failures so its screen can present a retry state instead of incorrectly showing an empty inbox.

## Before and after

Day lighting, captured locally in Chromium. Desktop and mobile examples retain the original frog, fonts, and layout while introducing the shared pond scenery.

| View | Before | After |
| --- | --- | --- |
| Desktop | ![Desktop before](visual-refinement/before-desktop.png) | ![Desktop after](visual-refinement/after-desktop.png) |
| Mobile | ![Mobile before](visual-refinement/before-mobile.png) | ![Mobile after](visual-refinement/after-mobile.png) |
