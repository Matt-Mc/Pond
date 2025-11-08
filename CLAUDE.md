# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Pond** is a Slow Social Media platform built on the ethos of slow social media (https://herman.bearblog.dev/slow-social-media/). It's a React Native application built with Expo, using **Supabase** as a Backend-as-a-Service for authentication, database, and storage.

### Core Philosophy & Features

- **Daily post limit** (5 posts/day) to encourage thoughtful content
- **Friend limit** (100 friends max) to maintain meaningful connections
- **Time-filtered feeds** (today/yesterday/week/month/all)
- **Markdown support** for rich post formatting (native only)
- **Multi-image posts** (up to 5 images per post)
- **Emoji reactions** (16 available emojis)
- **Privacy controls** (hide friend count, email visibility)
- **GDPR-compliant data export**
- **Progressive Web App (PWA)** with offline support and installability

## Tech Stack

### Core Framework
- **Expo SDK 54** with React Native 0.81.4
- **React 19.1.0** with the new architecture enabled
- **TypeScript** with strict mode enabled

### Backend & Storage
- **Supabase** for authentication, PostgreSQL database, and file storage
- **@supabase/supabase-js** ^2.58.0
- **@react-native-async-storage/async-storage** for session persistence

### Styling & UI
- **NativeWind v4** (Tailwind CSS for React Native)
- **React Native Reanimated** for animations
- **React Native Safe Area Context** for safe area handling
- **react-native-svg** for SVG support

### Media & Content
- **expo-image-picker** for image uploads
- **react-native-markdown-display** for markdown rendering (native only)
- **react-native-qrcode-svg** for QR code generation (native only)

### Cross-Platform Support & PWA
- **react-native-web** for web compatibility
- Deployed to **Vercel** for web hosting
- **Workbox** for service worker generation and caching strategies
- **Progressive Web App (PWA)** features:
  - Offline support with service workers
  - Installable to home screen (mobile & desktop)
  - App-like experience in standalone mode
  - Optimized caching for images, API calls, and static resources
  - Custom offline fallback page
  - Install prompt component

## Development Commands

```bash
# Install dependencies
npm install

# Start Expo development server
npm start

# Platform-specific runs
npm run android    # Android (requires Android SDK)
npm run ios        # iOS (requires macOS with Xcode)
npm run web        # Web browser

# Build for web (includes PWA service worker generation)
npm run build      # Outputs to /dist directory with service worker
npm run build:pwa  # Same as build (explicit PWA build command)
```

## Architecture

### Project Structure

```
pond/
├── App.tsx                    # Main entry point with custom navigation
├── index.ts                   # App registration
├── global.css                 # Tailwind directives
├── schema.sql                 # Complete PostgreSQL database schema
├── vercel.json                # Vercel deployment configuration
├── .env                       # Environment variables (Supabase credentials)
├── assets/                    # Icons, logos, splash screens
│   ├── icon.png
│   ├── adaptive-icon.png
│   ├── splash-icon.png
│   ├── favicon.png
│   ├── logo.svg
│   └── logo-zen.svg
└── src/
    ├── components/            # 12 reusable UI components
    ├── screens/               # 14 screen components
    ├── lib/                   # 8 utility/helper files
    └── types/                 # TypeScript type definitions
```

### Screens (14 Total)

**Authentication**
- `LandingScreen.tsx` - Initial landing with sign-up/sign-in
- `SignInScreen.tsx` - Email/password authentication
- `ResetPasswordScreen.tsx` - Password recovery

**Main Application**
- `FeedScreen.tsx` - Main feed with posts from friends, time-range filters
- `ProfileScreen.tsx` - User's own profile with posts and settings
- `UserProfileScreen.tsx` - View other users' profiles, send friend requests
- `SettingsScreen.tsx` - Profile editing, privacy settings, data export, admin access

**Social Features**
- `FriendsScreen.tsx` - List of accepted friends
- `FriendRequestsScreen.tsx` - Manage friend requests (incoming/outgoing)
- `SearchResultsScreen.tsx` - Search users by display name

**Admin & Legal**
- `AdminDashboardScreen.tsx` - Analytics dashboard (admin-only)
- `PrivacyPolicyScreen.tsx` - Privacy policy
- `TermsOfUseScreen.tsx` - Terms of service

### Components (12 Total)

**Post Components**
- `CreatePostBox.tsx` - Post creation with markdown toolbar, image uploads
- `PostContent.tsx` - Renders posts with markdown (native) or plain text (web)
- `PostReactions.tsx` - Emoji reaction system
- `ReactionTooltip.tsx` - Hover tooltip showing who reacted
- `ReactionUsersModal.tsx` - Modal with full list of users who reacted

**UI Components**
- `FeedHeader.tsx` - Feed screen header with search, profile, settings
- `LazyImage.tsx` - Optimized lazy loading image component (web)
- `ImageGallery.tsx` - Multi-image viewer (up to 5 images)
- `MarkdownToolbar.tsx` - Markdown formatting toolbar
- `Footer.tsx` - App footer

**PWA Features**
- `InstallPWA.tsx` - Install prompt for Progressive Web App
  - Automatically shown after 3 seconds on first visit (web only)
  - Hidden when already installed or running as PWA
  - Once per session (uses sessionStorage)
  - Dismissible for 7 days or 1 year
  - Uses usePWADetection hook to detect installed state

**Community Features**
- `CommunityButton.tsx` - Floating action button for community
- `CommunityModal.tsx` - Community interactions modal

### Library Files (src/lib/)

**Authentication & Core**
- `AuthContext.tsx` - Authentication state management with Context API
  - Methods: signIn, signUp, signOut, resetPassword, updatePassword
  - MFA/AAL level support
  - Session persistence with AsyncStorage
  - 10-second timeout protection
- `supabase.ts` - Supabase client configuration with auto-refresh

**Feature Modules**
- `reactions.ts` - Reaction functionality with optimistic UI updates
- `friendships.ts` - Friend system utilities (uses RPC for count)
- `storage.ts` - Image upload/delete for posts and profile pictures
- `admin.ts` - Admin status checking (5-min cache) and dashboard metrics
- `dataExport.ts` - GDPR-compliant user data export
- `usePWADetection.ts` - Custom hook to detect if app is running as installed PWA
  - Cross-browser compatible detection
  - Returns isPWA, isStandalone, isIOSStandalone, displayMode
  - Used to hide install prompt when already installed
  - Can be used anywhere to conditionally show/hide features

**Polyfills**
- `selectionPolyfill.ts` - Fixes IndexSizeError in React Native Web TextInput

### Type Definitions (src/types/)

**Database Types** (database.ts)
- `Post` - Content, images array (max 5), timestamps
- `Profile` - Display name, avatar, bio, hide_friend_count
- `ProfileSettings` - show_own_posts_in_feed, show_email, hide_discord_button
- `PostWithProfile` - Post with joined profile data
- `Reaction` - Emoji reactions with user info
- `ReactionGroup` - Aggregated reactions by emoji
- `Friendship` - Friend relationships (status, requester_id)

### Navigation

**Type:** Custom state-based navigation (no React Navigation library)

Navigation is managed in `App.tsx` using `useState` hooks. Screens are conditionally rendered based on `currentScreen` state. Navigation callbacks are passed as props to child components.

**Flow:**
```
Landing → SignIn → Feed (main) ↔ Profile ↔ Settings
                   ↓            ↓
            UserProfile    FriendRequests/Friends
                   ↓
            SearchResults
```

### State Management

**Approach:** React Context API + Local Component State

**Global State:**
- `AuthContext` - User session, authentication methods, MFA support

**Local State:**
- Each screen manages its own data fetching and state
- Direct Supabase client calls in components
- `useCallback` and `useEffect` hooks for data loading
- Optimistic UI updates for reactions

**No additional state management libraries** (Redux, MobX, etc.)

### Backend Integration

**Platform:** Supabase (Backend-as-a-Service)

**Database Tables:**
1. `profiles` - User profiles (display_name, avatar_url, bio, hide_friend_count)
2. `posts` - User posts (content, image_url array, created_at, updated_at)
3. `post_reactions` - Emoji reactions to posts
4. `friendships` - Friend relationships (user_id_1, user_id_2, status, requester_id)
5. `profile_settings` - User preferences
6. `admin_users` - Admin access control

**Storage Buckets:**
- `post-images` - Post image uploads (max 5 per post)
- `profile-pictures` - User avatar images

**RPC Functions:**
- `count_user_friends` - Optimized friend counting (bypasses RLS)

**Security:**
- Row Level Security (RLS) enabled on all tables
- Foreign key constraints throughout
- URL sanitization for post content
- Image deletion authorization checks

**Authentication:**
- Supabase Auth with email/password
- MFA support with AAL level checking
- Session persistence via AsyncStorage
- Password reset functionality

### Styling with NativeWind

The project uses NativeWind v4 for styling. Use Tailwind CSS classes directly in React Native components via the `className` prop:

```tsx
<View className="flex-1 bg-blue-500 items-center justify-center">
  <Text className="text-white text-2xl font-bold">Hello Pond!</Text>
</View>
```

**Important configuration files:**
- `babel.config.js` - Configured with NativeWind preset and JSX import source
- `metro.config.js` - NativeWind integration + web platform mocks
- `tailwind.config.js` - Scans `App.tsx` and `src/**/*`
- `global.css` - Must be imported in `App.tsx` for Tailwind to work

**Metro Mocks for Web:**
- `react-native-qrcode-svg` → empty (QR codes native-only)
- `react-native-markdown-display` → empty (markdown native-only)

### Expo Configuration

The app is configured in `app.json`:
- **New Architecture enabled** (`newArchEnabled: true`)
- Supports iOS, Android, and Web
- Android uses edge-to-edge mode with predictive back gesture disabled
- Web uses Metro bundler

## Platform-Specific Handling

**Native-Only Features:**
- Markdown rendering for posts
- QR code generation
- Full image picker functionality

**Web-Only Features:**
- Lazy image loading (`LazyImage` component)
- Selection polyfill for TextInput

**Cross-Platform:**
- All core features work on web, iOS, and Android
- Platform detection via `Platform.OS`
- Conditional rendering for platform-specific components

## Environment Variables

Required in `.env` file:
- `EXPO_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` - Your Supabase anonymous key

## TypeScript Configuration

- Uses `expo/tsconfig.base` as base configuration
- **Strict mode enabled** - all type checking is strict
- Type definitions centralized in `src/types/`

## Key Constraints & Limits

- **5 posts per day** per user
- **100 friends maximum** per user
- **5 images maximum** per post
- **16 emoji reactions** available
- **100 posts** fetched in feed
- **5-minute cache** for admin status

## Performance Optimizations

- Lazy image loading on web platform
- Optimistic UI updates for reactions
- Admin status caching (5 minutes)
- Limited batch fetching for posts
- Session persistence to reduce auth calls

## Deployment

**Web:** Deployed to Vercel
- Build: `npm run build` → exports to `/dist`
- Configuration in `vercel.json`

**Mobile:** Standard Expo deployment flow
- iOS: App Store via EAS Build
- Android: Google Play via EAS Build
