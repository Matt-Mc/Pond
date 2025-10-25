import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useState } from 'react';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import SignInScreen from './src/screens/SignInScreen';
import FeedScreen from './src/screens/FeedScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import UserProfileScreen from './src/screens/UserProfileScreen';
import FriendRequestsScreen from './src/screens/FriendRequestsScreen';

type Screen = 'feed' | 'profile' | 'settings' | 'userProfile' | 'friendRequests';

function AppContent() {
  const { user, loading } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>('feed');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);

  if (loading) {
    return (
      <View className="flex-1 bg-slate-900 items-center justify-center">
        <ActivityIndicator size="large" color="#14b8a6" />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <SignInScreen />
        <StatusBar style="light" />
      </>
    );
  }

  const handleNavigateToUserProfile = (userId: string) => {
    setViewingUserId(userId);
    setCurrentScreen('userProfile');
  };

  return (
    <>
      {currentScreen === 'feed' && (
        <FeedScreen
          onNavigateToProfile={() => setCurrentScreen('profile')}
          onNavigateToSettings={() => setCurrentScreen('settings')}
          onNavigateToUserProfile={handleNavigateToUserProfile}
        />
      )}
      {currentScreen === 'profile' && (
        <ProfileScreen
          onBack={() => setCurrentScreen('feed')}
          onNavigateToSettings={() => setCurrentScreen('settings')}
          onNavigateToFriendRequests={() => setCurrentScreen('friendRequests')}
        />
      )}
      {currentScreen === 'settings' && (
        <SettingsScreen onBack={() => setCurrentScreen('profile')} />
      )}
      {currentScreen === 'userProfile' && viewingUserId && (
        <UserProfileScreen
          userId={viewingUserId}
          onBack={() => setCurrentScreen('feed')}
        />
      )}
      {currentScreen === 'friendRequests' && (
        <FriendRequestsScreen onBack={() => setCurrentScreen('profile')} />
      )}
      <StatusBar style="light" />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
