# CLAUDE.md

Guidance for working in the **Pond** repository.

## Overview

**Pond** is a slow social media app built with **Expo SDK 54**, **React Native 0.81**, **React 19**, **NativeWind v4**, **React Navigation**, and **Supabase** (auth, PostgreSQL + RLS, storage). Web deploys to Vercel as an installable Workbox PWA.

### Core Features
- Chronological friends-only feed with daily posting limit (5/day), personal Ponds audiences, catch-up checkpoints, and weekly prompts
- Rich post composer (`PostEditor.web.tsx` via TipTap on web, native markdown toolbar on mobile) with local drafts, up to 5 private photos, and lightweight events + RSVPs + `.ics` calendar export
- Emoji reactions with picker & reactor modal, paginated comments, mini-profile cards with custom banners & pinned posts
- Mutual friendships, personal/moment/signup invite links, notifications, GDPR JSON data export, 2FA enrollment, and account deletion
- Time-of-day sky lighting (10 skies + automatic seasonal solar cycle) and animated pond frog scene with reduced-motion support

## Commands

```bash
npm run typecheck        # Strict TypeScript check
npm test                 # Typecheck + all unit/DB/security test suites
npm run build            # Expo web export + PWA injection + Workbox service worker
npm run qa:smoke         # Playwright smoke check against dist/ (desktop + mobile)
```

## Project Layout

- `App.tsx`, `index.ts` — entry point, fonts, providers, React Navigation stack
- `src/components/` — reusable UI components plus lightweight RN primitives in `src/components/ui.tsx`
- `src/screens/` — Auth (`Landing`, `Login`, `PrivacyPolicy`, `TermsOfUse`, `ConnectionInvite`) and App (`Feed`, `WelcomeTour`, `Profile`, `UserProfile`, `Settings`, `Friends`, `FriendRequests`, `Invites`, `SearchResults`, `Notifications`, `Post`, `AdminDashboard`)
- `src/lib/` — Supabase client, auth, reactions, comments, friendships, drafts, events, theme/sky engine, frog motion, storage, export
- `supabase/` — ordered SQL migrations and edge functions (`schema.sql` is the base snapshot)
- `scripts/` — unit/PGlite DB tests (`test-*.cjs`), PWA build hook (`inject-pwa.js`), and Playwright smoke suite (`qa-smoke.cjs`)

## Environment Variables

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
