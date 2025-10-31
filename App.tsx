import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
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
import CommunityButton from './src/components/CommunityButton';

type Screen = 'landing' | 'signIn' | 'resetPassword' | 'feed' | 'profile' | 'settings' | 'userProfile' | 'friendRequests' | 'friends' | 'searchResults' | 'adminDashboard';

function AppContent() {
  const { user, loading } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>('landing');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [resetPasswordEmail, setResetPasswordEmail] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideDiscordButton, setHideDiscordButton] = useState(false);

  // Set initial screen to feed when user is logged in
  // Must be before any conditional returns to follow Rules of Hooks
  useEffect(() => {
    if (user && (currentScreen === 'landing' || currentScreen === 'signIn' || currentScreen === 'resetPassword')) {
      setCurrentScreen('feed');
    }
  }, [user, currentScreen]); // Include currentScreen to ensure it runs when either changes

  // Load user settings for Discord button visibility
  useEffect(() => {
    if (user?.id) {
      loadUserSettings();
    }
  }, [user?.id]);

  const loadUserSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('profile_settings')
        .select('hide_discord_button')
        .eq('user_id', user?.id)
        .single();

      // Ignore error if settings don't exist yet (new user)
      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data?.hide_discord_button !== undefined) {
        setHideDiscordButton(data.hide_discord_button);
      }
    } catch (error) {
      console.error('Error loading user settings:', error);
    }
  };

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
        {currentScreen === 'landing' && (
          <LandingScreen onNavigateToSignIn={() => setCurrentScreen('signIn')} />
        )}
        {currentScreen === 'signIn' && (
          <SignInScreen
            onNavigateToResetPassword={(email) => {
              setResetPasswordEmail(email);
              setCurrentScreen('resetPassword');
            }}
            onNavigateToLanding={() => setCurrentScreen('landing')}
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
        />
      )}
      {currentScreen === 'profile' && (
        <ProfileScreen
          onBack={() => setCurrentScreen('feed')}
          onNavigateToSettings={() => setCurrentScreen('settings')}
          onNavigateToFriendRequests={() => setCurrentScreen('friendRequests')}
          onNavigateToFriends={() => setCurrentScreen('friends')}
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
      {!hideDiscordButton && <CommunityButton />}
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
