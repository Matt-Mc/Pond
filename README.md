# Pond 🌊

A Slow Social Media platform built on the ethos of https://herman.bearblog.dev/slow-social-media/

## Tech Stack

- **Expo SDK 54** - React Native framework
- **TypeScript** - Type-safe JavaScript
- **NativeWind v4** - Tailwind CSS for React Native
- **React Native Reanimated** - Animations
- **React Native Safe Area Context** - Safe area handling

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

### Installation

```bash
cd pond
npm install
```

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

## Scripts

- `npm start` - Start the Expo development server
- `npm run android` - Run on Android
- `npm run ios` - Run on iOS
- `npm run web` - Run on web browser
