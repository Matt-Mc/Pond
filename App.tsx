import './src/lib/selectionPolyfill';
import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Text, AppState, AppStateStatus } from 'react-native';
import { useState, useEffect } from 'react';
import { Image } from 'react-native';
import { LOGO_IMAGE } from './src/constants/assets';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import { ToastProvider } from './src/lib/ToastContext';
import LandingScreen from './src/screens/LandingScreen';
import LoadingScreen from './src/components/LoadingScreen';
import SignInScreen from './src/screens/SignInScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import FeedScreen from './src/screens/FeedScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import UserProfileScreen from './src/screens/UserProfileScreen';
import FriendRequestsScreen from './src/screens/FriendRequestsScreen';
import FriendsScreen from './src/screens/FriendsScreen';
import SearchResultsScreen from './src/screens/SearchResultsScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import TermsOfUseScreen from './src/screens/TermsOfUseScreen';
import InvitesScreen from './src/screens/InvitesScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import PostScreen from './src/screens/PostScreen';

import InstallPWA from './src/components/InstallPWA';
import { useFonts, Merriweather_400Regular, Merriweather_700Bold } from '@expo-google-fonts/merriweather';
import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

type Screen = 'landing' | 'signIn' | 'resetPassword' | 'feed' | 'profile' | 'settings' | 'userProfile' | 'friendRequests' | 'friends' | 'searchResults' | 'adminDashboard' | 'privacyPolicy' | 'termsOfUse' | 'invites' | 'notifications' | 'post';

function AppContent() {
  const { user, loading, lastSignOutWasTimeout, clearTimeoutFlag } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>('landing');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [viewingPostId, setViewingPostId] = useState<string | null>(null);
  const [resetPasswordEmail, setResetPasswordEmail] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [authTimeout, setAuthTimeout] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [isReturning, setIsReturning] = useState(false);
  const [backgroundTime, setBackgroundTime] = useState<number | null>(null);

  const [fontsLoaded] = useFonts({
    Merriweather_400Regular,
    Merriweather_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Set initial screen to feed when user is logged in
  useEffect(() => {
    console.log('App.tsx - User state changed:', !!user, 'Current screen:', currentScreen);

    if (user && (currentScreen === 'landing' || currentScreen === 'signIn' || currentScreen === 'resetPassword')) {
      console.log('Redirecting to feed screen');
      setCurrentScreen('feed');
    }
    // Reset to landing or sign-in page when user logs out
    if (!user && currentScreen !== 'landing' && currentScreen !== 'signIn' && currentScreen !== 'resetPassword' && currentScreen !== 'privacyPolicy' && currentScreen !== 'termsOfUse') {
      // If sign-out was due to timeout, go directly to sign-in screen
      if (lastSignOutWasTimeout) {
        console.log('User logged out due to session timeout, redirecting to sign-in');
        setCurrentScreen('signIn');
        clearTimeoutFlag();
      } else {
        console.log('User logged out, redirecting to landing');
        setCurrentScreen('landing');
      }
    }
  }, [user, currentScreen, lastSignOutWasTimeout, clearTimeoutFlag]);

  // Add timeout for auth loading
  useEffect(() => {
    if (loading) {
      const timeout = setTimeout(() => {
        console.error('Auth loading timeout - forcing show landing screen');
        setAuthTimeout(true);
      }, 10000); // 10 second timeout

      return () => clearTimeout(timeout);
    } else {
      setAuthTimeout(false);
    }
  }, [loading]);

  // Handle invite code from URL (web only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const inviteMatch = path.match(/^\/invite\/([A-Z0-9]+)$/i);

      if (inviteMatch) {
        const code = inviteMatch[1].toUpperCase();
        console.log('Detected invite code from URL:', code);
        setInviteCode(code);

        // Navigate to sign-in screen if not logged in
        if (!user) {
          setCurrentScreen('signIn');
        }

        // Clear the invite URL from history (but keep the code in state)
        window.history.replaceState({}, '', '/');
      }
    }
  }, [user]);

  // Handle AppState changes (background -> active)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' && user) {
        // Record when app goes to background
        setBackgroundTime(Date.now());
        console.log('App went to background');
      } else if (nextAppState === 'active' && user && backgroundTime) {
        const timeInBackground = Date.now() - backgroundTime;
        const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds

        console.log(`App returned to foreground after ${Math.round(timeInBackground / 1000)}s`);

        // Only show loading screen if user was away for more than 5 minutes
        if (timeInBackground > fiveMinutes) {
          console.log('Showing welcome back screen (user was away for > 5 minutes)');
          setIsReturning(true);

          // Minimum delay to show the "Welcome back" message
          const minDelayPromise = new Promise(resolve => setTimeout(resolve, 1500));

          await minDelayPromise;
          setIsReturning(false);
        } else {
          console.log('No welcome back screen (user was away for < 5 minutes)');
        }

        setBackgroundTime(null);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [user, backgroundTime]);

  if (!fontsLoaded) {
    return null;
  }

  if (loading && !authTimeout) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center">
        <Image source={LOGO_IMAGE} style={{ width: 80, height: 80 }} resizeMode="contain" />
        <Text className="text-3xl font-serif font-bold text-pond-accent mt-4">
          pond.
        </Text>
        <ActivityIndicator size="large" color="#3A6B58" className="mt-8" />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        {currentScreen === 'landing' && (
          <LandingScreen
            onNavigateToSignIn={() => setCurrentScreen('signIn')}
            onNavigateToPrivacyPolicy={() => setCurrentScreen('privacyPolicy')}
            onNavigateToTermsOfUse={() => setCurrentScreen('termsOfUse')}
          />
        )}
        {currentScreen === 'signIn' && (
          <SignInScreen
            onNavigateToResetPassword={(email) => {
              setResetPasswordEmail(email);
              setCurrentScreen('resetPassword');
            }}
            onNavigateToLanding={() => setCurrentScreen('landing')}
            inviteCode={inviteCode || undefined}
          />
        )}
        {currentScreen === 'resetPassword' && (
          <ResetPasswordScreen
            onBack={() => setCurrentScreen('signIn')}
            initialEmail={resetPasswordEmail}
          />
        )}
        {currentScreen === 'privacyPolicy' && (
          <PrivacyPolicyScreen onBack={() => setCurrentScreen('landing')} />
        )}
        {currentScreen === 'termsOfUse' && (
          <TermsOfUseScreen onBack={() => setCurrentScreen('landing')} />
        )}
        <InstallPWA />
        <StatusBar style="light" />
      </>
    );
  }

  const handleNavigateToUserProfile = (userId: string) => {
    // If viewing own profile, navigate to profile screen instead
    if (user && userId === user.id) {
      setCurrentScreen('profile');
    } else {
      setViewingUserId(userId);
      setCurrentScreen('userProfile');
    }
  };

  const handleNavigateToSearch = (query: string) => {
    setSearchQuery(query);
    setCurrentScreen('searchResults');
  };

  return (
    <>
      {currentScreen === 'feed' && (
        <FeedScreen
          onNavigateToProfile={() => setCurrentScreen('profile')}
          onNavigateToSettings={() => setCurrentScreen('settings')}
          onNavigateToUserProfile={handleNavigateToUserProfile}
          onNavigateToSearch={handleNavigateToSearch}
          onNavigateToNotifications={() => setCurrentScreen('notifications')}
        />
      )}
      {currentScreen === 'profile' && (
        <ProfileScreen
          onBack={() => setCurrentScreen('feed')}
          onNavigateToSettings={() => setCurrentScreen('settings')}
          onNavigateToFriendRequests={() => setCurrentScreen('friendRequests')}
          onNavigateToFriends={() => setCurrentScreen('friends')}
          onNavigateToInvites={() => setCurrentScreen('invites')}
        />
      )}
      {currentScreen === 'settings' && (
        <SettingsScreen
          onBack={() => setCurrentScreen('profile')}
          onNavigateToAdminDashboard={() => setCurrentScreen('adminDashboard')}
        />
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
      {currentScreen === 'friends' && (
        <FriendsScreen
          onBack={() => setCurrentScreen('profile')}
          onNavigateToUserProfile={handleNavigateToUserProfile}
        />
      )}
      {currentScreen === 'invites' && (
        <InvitesScreen
          onBack={() => setCurrentScreen('profile')}
          onNavigateToUserProfile={handleNavigateToUserProfile}
        />
      )}
      {currentScreen === 'searchResults' && (
        <SearchResultsScreen
          searchQuery={searchQuery}
          onBack={() => setCurrentScreen('feed')}
          onNavigateToUserProfile={handleNavigateToUserProfile}
        />
      )}
      {currentScreen === 'adminDashboard' && (
        <AdminDashboardScreen onBack={() => setCurrentScreen('settings')} />
      )}
      {currentScreen === 'notifications' && (
        <NotificationsScreen
          onBack={() => setCurrentScreen('feed')}
          onNavigateToFriendRequests={() => setCurrentScreen('friendRequests')}
          onNavigateToPost={(postId) => {
            setViewingPostId(postId);
            setCurrentScreen('post');
          }}
        />
      )}
      {currentScreen === 'post' && viewingPostId && (
        <PostScreen
          postId={viewingPostId}
          onBack={() => setCurrentScreen('notifications')}
          onNavigateToProfile={handleNavigateToUserProfile}
        />
      )}

      <LoadingScreen visible={isReturning} message="Welcome back..." />
      <InstallPWA />
      <StatusBar style="light" />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ToastProvider>
  );
}
