import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { useToast } from '../lib/ToastContext';
import NotificationBell from './NotificationBell';
import { getUnreadCount } from '../lib/notifications';

// Enable LayoutAnimation for Android
// if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
//   UIManager.setLayoutAnimationEnabledExperimental(true);
// }

interface FeedHeaderProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToUserProfile: (userId: string) => void;
  onNavigateToSearch: (query: string) => void;
  onNavigateToNotifications: () => void;
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
}

export default function FeedHeader({ onNavigateToProfile, onNavigateToSettings, onNavigateToUserProfile, onNavigateToSearch, onNavigateToNotifications }: FeedHeaderProps) {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [hasPendingRequests, setHasPendingRequests] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const loadProfileData = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', user.id)
        .single();

      if (error) throw error;
      if (data?.avatar_url) {
        setAvatarUrl(data.avatar_url);
      }
    } catch (error) {
      console.error('Error loading profile data:', error);
    }
  }, [user?.id]);

  const checkPendingRequests = useCallback(async () => {
    if (!user) return;

    try {
      const { count, error } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`)
        .neq('requester_id', user.id);

      if (error) throw error;

      setHasPendingRequests((count || 0) > 0);
    } catch (error: any) {
      console.error('Error checking pending requests:', error);
    }
  }, [user]);

  // Load profile data and check pending requests
  useEffect(() => {
    if (user) {
      loadProfileData();
      checkPendingRequests();
    }
  }, [user, loadProfileData, checkPendingRequests]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error: any) {
      console.error('Sign out error:', error.message);
    }
  };

  const handleSearch = useCallback(async (query: string) => {
    const trimmedQuery = query.trim();

    if (trimmedQuery.length === 0) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    setIsSearching(true);

    try {
      // Case-insensitive partial match search for display_name
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .ilike('display_name', `%${trimmedQuery}%`)
        .limit(10);

      if (error) {
        throw error;
      }

      setSearchResults(data || []);
      setShowResults(true);
    } catch (error: any) {
      console.error('Error searching for user:', error);
      toast.showError('Failed to search for user: ' + error.message);
    } finally {
      setIsSearching(false);
    }
  }, [toast]);

  const handleSelectUser = (userId: string) => {
    setSearchQuery('');
    setSearchResults([]);
    setShowResults(false);
    onNavigateToUserProfile(userId);
  };

  const handleSearchSubmit = () => {
    if (searchQuery.trim().length > 0) {
      setShowResults(false);
      onNavigateToSearch(searchQuery.trim());
    }
  };

  // Debounce search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(searchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, handleSearch]);

  // Get user's display name or email
  const displayName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';

  return (
    <View className="bg-pond-surface/95 border-b border-pond-sand py-2 backdrop-blur-md" style={{ zIndex: 100 }}>
      {/* Top Bar content */}
      <View className="flex-row items-center justify-between px-4" style={{ zIndex: 100 }}>
        {/* Profile picture - click to go to profile */}
        <TouchableOpacity
          onPress={onNavigateToProfile}
          className="flex-row items-center relative"
        >
          <Avatar avatarUrl={avatarUrl} displayName={displayName} size="sm" />
          {/* Red dot indicator for pending friend requests */}
          {hasPendingRequests && (
            <View className="absolute top-0 right-0 w-3 h-3 rounded-full bg-pond-warm border-2 border-pond-page" />
          )}
        </TouchableOpacity>

        {/* Search bar */}
        <View className="flex-1 mx-4" style={{ zIndex: 100 }}>
          <View className="flex-row items-center border border-pond-sand bg-pond-sand/30 rounded-full px-4">
            <TextInput
              className="flex-1 text-base py-2 text-pond-text"
              placeholder="Search users..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
            {isSearching && (
              <Text className="text-pond-subtext text-sm px-2">...</Text>
            )}
            {searchQuery.length > 0 && !isSearching && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setShowResults(false);
                }}
                className="px-2"
              >
                <Text className="text-pond-subtext text-sm">✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Search results dropdown */}
          {showResults && searchQuery.length > 0 && (
            <View
              className="absolute top-full left-0 right-0 mt-2 bg-pond-surface border border-pond-sand rounded-2xl shadow-lg overflow-hidden"
              style={{
                zIndex: 1000,
                maxHeight: 320,
              }}
            >
              {searchResults.length > 0 ? (
                <ScrollView
                  style={{ maxHeight: 320 }}
                  nestedScrollEnabled={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {searchResults.map((result) => {
                    return (
                      <TouchableOpacity
                        key={result.id}
                        onPress={() => handleSelectUser(result.id)}
                        className="flex-row items-center px-4 py-3 border-b border-pond-sand last:border-0 hover:bg-pond-sand/20"
                        activeOpacity={0.7}
                      >
                        <Avatar avatarUrl={result.avatar_url} displayName={result.display_name || 'U'} size="xs" className="mr-3" />
                        <Text className="text-pond-text text-base font-medium">{result.display_name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : (
                <View className="px-4 py-4">
                  <Text className="text-pond-subtext text-center text-sm">
                    No users found
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Notifications and Logout */}
        <View className="flex-row items-center">
          <NotificationBell
            onPress={onNavigateToNotifications}
            className="mr-3"
          />

          {/* Logout button - Minimalist icon or text */}
          <TouchableOpacity
            onPress={handleSignOut}
            className="bg-pond-accent px-4 py-2 rounded-full hover:bg-pond-accent-hover transition-colors shadow-md"
          >
            <Text className="text-white text-sm font-medium">Logout</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
