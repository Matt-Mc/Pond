import './src/lib/selectionPolyfill';
import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Text, AppState, AppStateStatus } from 'react-native';
import { useState, useEffect } from 'react';
import { Image } from 'react-native';
import { LOGO_IMAGE } from './src/constants/assets';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import { ToastProvider } from './src/lib/ToastContext';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './src/navigation/types';
import { supabase } from './src/lib/supabase';

import LandingScreen from './src/screens/LandingScreen';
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
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold
} from '@expo-google-fonts/manrope';
import { useRef } from 'react';
import { tokenRefreshManager } from './src/lib/tokenRefreshManager';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppContent() {
  const { user, loading, lastSignOutWasTimeout, clearTimeoutFlag } = useAuth();
  const [authTimeout, setAuthTimeout] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [backgroundTime, setBackgroundTime] = useState<number | null>(null);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [processingOAuth, setProcessingOAuth] = useState(false);

  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const [resetPasswordMode, setResetPasswordMode] = useState(false);

  const [fontsLoaded] = useFonts({
    Merriweather_400Regular,
    Merriweather_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  // Handle timeout logout redirection (handled by conditional rendering of stacks now mainly)
  useEffect(() => {
    if (lastSignOutWasTimeout && !user) {
      console.log('User logged out due to session timeout');
      clearTimeoutFlag();
      // Navigation will automatically switch to Auth stack
    }
  }, [lastSignOutWasTimeout, user, clearTimeoutFlag]);

  // Delay showing loading screen to avoid flash for quick loads
  useEffect(() => {
    if (loading) {
      // Only show loading screen if it takes longer than 1.5 seconds
      const showLoadingTimer = setTimeout(() => {
        setShowLoadingScreen(true);
      }, 1500);

      // Timeout to force show landing if auth takes too long
      const authTimeoutTimer = setTimeout(() => {
        console.error('Auth loading timeout - forcing show landing screen');
        setAuthTimeout(true);
      }, 10000); // 10 second timeout

      return () => {
        clearTimeout(showLoadingTimer);
        clearTimeout(authTimeoutTimer);
      };
    } else {
      setAuthTimeout(false);
      setShowLoadingScreen(false);
    }
  }, [loading]);

  // Handle OAuth callback from Google SSO (web only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;

      // Check if URL contains OAuth tokens from Google redirect
      if (hash && hash.includes('access_token')) {
        setProcessingOAuth(true);

        // With detectSessionInUrl: true, Supabase will automatically parse the session
        // We just need to clean up the URL after a short delay
        setTimeout(() => {
          window.history.replaceState({}, '', '/');
          setProcessingOAuth(false);
        }, 1000);
      }
    }
  }, []);

  // Handle invite code from URL (web only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const inviteMatch = path.match(/^\/invite\/([A-Z0-9]+)$/i);

      if (inviteMatch) {
        const code = inviteMatch[1].toUpperCase();
        console.log('Detected invite code from URL:', code);
        setInviteCode(code);

        // Clear the invite URL from history (but keep the code in state)
        window.history.replaceState({}, '', '/');
      }
    }
  }, [user]);

  // Handle password reset URL (web only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;

      // Check if user is on /reset-password route
      if (path === '/reset-password') {
        console.log('Detected password reset URL');
        setResetPasswordMode(true);

        // Clear the reset password URL from history (Supabase tokens are in hash)
        window.history.replaceState({}, '', '/');
      }
    }
  }, []);

  // Navigate to ResetPassword screen when resetPasswordMode is true
  useEffect(() => {
    if (resetPasswordMode && navigationRef.current) {
      // Navigate to ResetPassword screen
      navigationRef.current.reset({
        index: 0,
        routes: [{ name: 'ResetPassword', params: { isResetFlow: true } }],
      });
    }
  }, [resetPasswordMode]);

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

        // Mark pending refresh if user was away for more than 5 minutes
        // The refresh will happen on the next user action
        if (timeInBackground > fiveMinutes) {
          console.log('User was away for > 5 minutes - marking pending refresh for next action');
          tokenRefreshManager.markPendingRefresh();
        } else {
          console.log('No pending refresh needed (user was away for < 5 minutes)');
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

  if (processingOAuth || (loading && !authTimeout && showLoadingScreen)) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center">
        <Image source={LOGO_IMAGE} style={{ width: 80, height: 80 }} resizeMode="contain" />
        <Text className="text-4xl font-heading font-bold text-pond-accent mt-4">
          pond.
        </Text>
        <ActivityIndicator size="large" color="#3A6B58" className="mt-8" />
        <Text className="text-pond-subtext mt-4">Signing you in...</Text>
      </View>
    );
  }

  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
          {!user ? (
            // Auth Group
            <Stack.Group>
              <Stack.Screen name="Landing" component={LandingScreen} options={{ title: "pond" }} />
              <Stack.Screen name="SignIn" component={SignInScreen} options={{ title: "pond" }} initialParams={{ inviteCode: inviteCode || undefined }} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: "pond" }} />
              <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ title: "pond" }} />
              <Stack.Screen name="TermsOfUse" component={TermsOfUseScreen} options={{ title: "pond" }} />
            </Stack.Group>
          ) : (
            // App Group
            <Stack.Group>
              <Stack.Screen name="Feed" component={FeedScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "pond" }} />
              <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "pond" }} />
              <Stack.Screen name="FriendRequests" component={FriendRequestsScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Friends" component={FriendsScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Invites" component={InvitesScreen} options={{ title: "pond" }} />
              <Stack.Screen name="SearchResults" component={SearchResultsScreen} options={{ title: "pond" }} />
              <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: "pond" }} />
              <Stack.Screen name="Post" component={PostScreen} options={{ title: "pond" }} initialParams={{ postId: '' }} />
            </Stack.Group>
          )}
        </Stack.Navigator >
      </NavigationContainer >

      <InstallPWA />
      <StatusBar style="light" />
    </>
  );
}

export default function App() {
  return (
    <GluestackUIProvider mode="light">
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </GluestackUIProvider>
  );
}
