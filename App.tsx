import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import SignInScreen from './src/screens/SignInScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import FeedScreen from './src/screens/FeedScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import UserProfileScreen from './src/screens/UserProfileScreen';
import FriendRequestsScreen from './src/screens/FriendRequestsScreen';

type Screen = 'signIn' | 'resetPassword' | 'feed' | 'profile' | 'settings' | 'userProfile' | 'friendRequests';

function AppContent() {
  const { user, loading } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>('signIn');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [resetPasswordEmail, setResetPasswordEmail] = useState('');

  // Set initial screen to feed when user is logged in
  // Must be before any conditional returns to follow Rules of Hooks
  useEffect(() => {
    if (user && (currentScreen === 'signIn' || currentScreen === 'resetPassword')) {
      setCurrentScreen('feed');
    }
  }, [user]); // Only depend on user to avoid infinite loop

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
        {currentScreen === 'signIn' && (
          <SignInScreen
            onNavigateToResetPassword={(email) => {
              setResetPasswordEmail(email);
              setCurrentScreen('resetPassword');
            }}
          />
        )}
        {currentScreen === 'resetPassword' && (
          <ResetPasswordScreen
            onBack={() => setCurrentScreen('signIn')}
            initialEmail={resetPasswordEmail}
          />
        )}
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
