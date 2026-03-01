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
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import FloatingLogoMark from './src/components/FloatingLogoMark';

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppContent() {
  const { user, loading } = useAuth();
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [processingOAuth, setProcessingOAuth] = useState(false);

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

  // Handle OAuth callback from providers (web only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const { pathname, hash } = window.location;
      const isLegacyPresetPath = /^\/[1-5]\/?$/.test(pathname);

      // Check if URL contains OAuth tokens from redirect
      if (hash && hash.includes('access_token')) {
        setProcessingOAuth(true);

        // Supabase will automatically parse the session with detectSessionInUrl: true
        // Clean up the URL immediately
        window.history.replaceState({}, '', '/');
        
        // Give Supabase a moment to process the session
        setTimeout(() => {
          setProcessingOAuth(false);
        }, 500);
      } else if (isLegacyPresetPath) {
        window.history.replaceState({}, '', '/');
      }
    }
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  if (processingOAuth || (loading && showLoadingScreen)) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#FAF7F0',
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
            backgroundColor: '#F5EDE0',
            opacity: 0.55,
          }}
        />
        <FloatingLogoMark size={120} />
        <Text
          style={{
            fontSize: 36,
            fontWeight: '700',
            color: '#6B5B4F',
            marginTop: 12,
          }}
        >
          pond.
        </Text>
        <ActivityIndicator size="large" color="#8B7355" className="mt-8" />
        <Text style={{ color: '#8B8378', marginTop: 16, fontSize: 16 }}>
          Signing you in...
        </Text>
      </View>
    );
  }

  return (
    <>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
          {!user ? (
            // Auth Group
            <Stack.Group>
              <Stack.Screen name="Landing" component={LandingScreen} options={{ title: "pond" }} />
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
        </Stack.Navigator>
      </NavigationContainer>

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
