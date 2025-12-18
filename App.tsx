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
import { 
  Manrope_400Regular, 
  Manrope_500Medium, 
  Manrope_600SemiBold, 
  Manrope_700Bold 
} from '@expo-google-fonts/manrope';
import { useRef } from 'react';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppContent() {
  const { user, loading, lastSignOutWasTimeout, clearTimeoutFlag } = useAuth();
  const [authTimeout, setAuthTimeout] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [isReturning, setIsReturning] = useState(false);
  const [backgroundTime, setBackgroundTime] = useState<number | null>(null);

  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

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
        <Text className="text-4xl font-heading font-bold text-pond-accent mt-4">
          pond.
        </Text>
        <ActivityIndicator size="large" color="#3A6B58" className="mt-8" />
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
              <Stack.Screen name="Landing" component={LandingScreen} />
              <Stack.Screen name="SignIn" component={SignInScreen} initialParams={{ inviteCode: inviteCode || undefined }} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
              <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
              <Stack.Screen name="TermsOfUse" component={TermsOfUseScreen} />
            </Stack.Group>
          ) : (
            // App Group
            <Stack.Group>
              <Stack.Screen name="Feed" component={FeedScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="UserProfile" component={UserProfileScreen} />
              <Stack.Screen name="FriendRequests" component={FriendRequestsScreen} />
              <Stack.Screen name="Friends" component={FriendsScreen} />
              <Stack.Screen name="Invites" component={InvitesScreen} />
              <Stack.Screen name="SearchResults" component={SearchResultsScreen} />
              <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
              <Stack.Screen name="Notifications" component={NotificationsScreen} />
              <Stack.Screen name="Post" component={PostScreen} initialParams={{ postId: '' }} />
            </Stack.Group>
          )}
        </Stack.Navigator >
      </NavigationContainer >

      <LoadingScreen visible={isReturning} message="Welcome back..." />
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
