import './src/lib/selectionPolyfill';
import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Text } from 'react-native';
import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import { ToastProvider } from './src/lib/ToastContext';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './src/navigation/types';
import LandingScreen from './src/screens/LandingScreen';
import appConfig from './app.json';
import LoginScreen from './src/screens/LoginScreen';
import FeedScreen from './src/screens/FeedScreen';
import WelcomeTourScreen from './src/screens/WelcomeTourScreen';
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
import ConnectionInviteScreen from './src/screens/ConnectionInviteScreen';
import { clearInviteReturn, initialInviteKey } from './src/lib/inviteReturn';
import NotificationsScreen from './src/screens/NotificationsScreen';
import PostScreen from './src/screens/PostScreen';
import { MiniProfileProvider } from './src/components/MiniProfile';
import InstallPWA from './src/components/InstallPWA';
import { useFonts } from 'expo-font';
import { Merriweather_400Regular } from '@expo-google-fonts/merriweather/400Regular';
import { Merriweather_700Bold } from '@expo-google-fonts/merriweather/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import FloatingLogoMark from './src/components/FloatingLogoMark';
import { PondThemeProvider, usePondTheme } from './src/lib/theme/PondThemeContext';

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppContent() {
  const { user, loading } = useAuth();
  const { palette, isDarkStatusBar, motionScale } = usePondTheme();
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [inviteKey, setInviteKey] = useState(initialInviteKey);
  const publicPath = typeof window !== 'undefined' ? window.location?.pathname : undefined;
  const initialPublicRoute = publicPath === '/login' || publicPath === '/signup' ? 'Login' : 'Landing';

  const [fontsLoaded, fontError] = useFonts({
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

  // Delay showing loading screen to avoid flash for quick loads
  useEffect(() => {
    if (loading) {
      // Only show loading screen if it takes longer than 1.5 seconds
      const showLoadingTimer = setTimeout(() => {
        setShowLoadingScreen(true);
      }, 1500);

      return () => {
        clearTimeout(showLoadingTimer);
      };
    } else {
      setShowLoadingScreen(false);
    }
  }, [loading]);

  // Let Supabase finish reading the callback before removing its URL fragment.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const { pathname, hash } = window.location;
      const isLegacyPresetPath = /^\/[1-5]\/?$/.test(pathname);

      if (user && !loading && hash.includes('access_token')) {
        window.history.replaceState({}, '', inviteKey ? '/invite/' + encodeURIComponent(inviteKey) : '/');
      } else if (isLegacyPresetPath) {
        window.history.replaceState({}, '', '/');
      }
    }
  }, [user, loading, inviteKey]);

  useEffect(() => {
    if (user && (publicPath === '/login' || publicPath === '/signup')) {
      window.history.replaceState({}, '', '/');
    }
  }, [user, publicPath]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Keep the web startup view until the first route is known, including on session restores.
  if (loading && typeof document !== 'undefined' && document.getElementById('pond-entry')) {
    return null;
  }

  if (loading && (showLoadingScreen || inviteKey)) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.page,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 32,
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '55%',
            backgroundColor: palette.surfaceMuted,
            opacity: 0.55,
          }}
        />
        <FloatingLogoMark size={120} />
        <Text
          style={{
            fontSize: 36,
            fontWeight: '700',
            color: palette.textSoft,
            marginTop: 12,
          }}
        >
          pond.
        </Text>
        <ActivityIndicator size="large" color={palette.accent} className="mt-8" />
        <Text style={{ color: palette.subtext, marginTop: 16, fontSize: 16 }}>
          Signing you in...
        </Text>
      </View>
    );
  }

  return (
    <>
      <NavigationContainer onReady={() => {
        if (typeof document !== 'undefined') {
          document.getElementById('pond-entry')?.remove();
          document.documentElement.classList.remove('pond-starting');
        }
      }}>
        <MiniProfileProvider key={user?.id || 'guest'} viewerId={user?.id}>
        <Stack.Navigator
          key={user?.id || 'guest'}
          screenOptions={{ headerShown: false, animation: motionScale ? 'fade' : 'none' }}
          initialRouteName={inviteKey ? 'ConnectionInvite' : user ? 'Feed' : initialPublicRoute}
        >
          {inviteKey && <Stack.Screen name="ConnectionInvite" options={{ title: 'Pond invitation' }}>
            {props => <ConnectionInviteScreen {...props} inviteKey={inviteKey} onFinish={() => {
              clearInviteReturn();
              setInviteKey(null);
            }} />}
          </Stack.Screen>}
          {!user ? (
            // Auth Group
            <Stack.Group>
              <Stack.Screen name="Landing" component={LandingScreen} options={{ title: appConfig.expo.web.name }} />
              <Stack.Screen name="Login" component={LoginScreen} options={{ title: "pond" }} />
              <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ title: "pond" }} />
              <Stack.Screen name="TermsOfUse" component={TermsOfUseScreen} options={{ title: "pond" }} />
            </Stack.Group>
          ) : (
            // App Group
            <Stack.Group>
              <Stack.Screen name="Feed" component={FeedScreen} options={{ title: "pond" }} />
              <Stack.Screen name="WelcomeTour" component={WelcomeTourScreen} options={{ title: "Welcome to Pond" }} />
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
        </Stack.Navigator>
        </MiniProfileProvider>
      </NavigationContainer>

      <InstallPWA />
      <StatusBar style={isDarkStatusBar ? 'dark' : 'light'} />
    </>
  );
}

export default function App() {
  return (
    <GluestackUIProvider mode="light">
      <PondThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </ToastProvider>
      </PondThemeProvider>
    </GluestackUIProvider>
  );
}
