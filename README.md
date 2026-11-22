# Pond 🌊

[Pond](https://pondsocial.ca/) is a slow social network for close friends, inspired by the ethos of [Slow Social Media](https://herman.bearblog.dev/slow-social-media/). Share a story or photo from your week, reply to your friends, and mark your feed caught up when you’re done.

## Features

- **Thoughtful Posting** - Create posts with support for rich text and images
- **Friend System** - Connect with friends through requests and manage your network
- **Reactions** - Express yourself with emoji reactions to posts
- **User Profiles** - Customizable profiles with bio and avatar
- **Search** - Find and connect with other users
- **Community Features** - Engage with your network in meaningful ways
- **Secure Authentication** - Email-based auth with password reset

## Tech Stack

- **Expo SDK 54** with React Native 0.81.4
- **React 19.1.0** with new architecture enabled
- **TypeScript** with strict mode for type safety
- **Supabase** - Backend as a service (database, auth, storage)
- **NativeWind v4** - Tailwind CSS for React Native styling
- **React Native Reanimated** - Smooth animations
- **React Native Safe Area Context** - Safe area handling
- **AsyncStorage** - Persistent local storage

## Project Structure

```
pond/
├── src/
│   ├── components/    # Reusable UI components
│   ├── screens/       # Screen components
│   ├── lib/          # Utility functions and helpers
│   └── types/        # TypeScript type definitions
├── App.tsx           # Main app entry point
├── global.css        # Tailwind CSS directives
├── tailwind.config.js
├── babel.config.js
├── metro.config.js
└── nativewind-env.d.ts
```

## Getting Started

### Prerequisites

- Node.js (v18 or later)
- npm or yarn
- For iOS: macOS with Xcode
- For Android: Android Studio with SDK
- A Supabase project (free tier available at [supabase.com](https://supabase.com))

### Installation

1. Clone the repository and install dependencies:

```bash
cd pond
npm install
```

2. Set up environment variables:

Create a `.env` file in the root directory:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Get these values from your Supabase project settings.

### Running the App

```bash
# Start development server
npm start

# Run on web
npm run web

# Run on iOS (requires macOS with Xcode)
npm run ios

# Run on Android (requires Android SDK)
npm run android
```

## Development

The app uses NativeWind for styling. You can use Tailwind CSS classes directly in your components:

```tsx
import { View, Text } from 'react-native';

export default function MyComponent() {
  return (
    <View className="flex-1 bg-blue-500 items-center justify-center">
      <Text className="text-white text-2xl font-bold">
        Hello Pond!
      </Text>
    </View>
  );
}
```

## Available Scripts

- `npm start` - Start the Expo development server
- `npm run android` - Run on Android
- `npm run ios` - Run on iOS
- `npm run web` - Run on web browser
- `npm run build` - Export web build for production

## Architecture & Key Concepts

### Styling with NativeWind

NativeWind brings Tailwind CSS to React Native. All styling uses the `className` prop with Tailwind utility classes. The configuration is fully set up in:
- `tailwind.config.js` - Tailwind configuration
- `babel.config.js` - NativeWind Babel preset
- `metro.config.js` - Metro bundler config with NativeWind
- `global.css` - Tailwind directives

### Authentication

The app uses Supabase Auth with session persistence via AsyncStorage. The `AuthContext` (src/lib/AuthContext.tsx:1) provides authentication state throughout the app.

### Navigation

Currently using a simple state-based navigation system. Screens are conditionally rendered based on the current screen state in App.tsx:1.

## Contributing

This is a personal project, but feedback and suggestions are welcome! Feel free to open an issue to discuss potential changes.
