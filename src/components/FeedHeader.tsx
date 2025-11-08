import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform, Alert } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import LazyImage from './LazyImage';

interface FeedHeaderProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToUserProfile: (userId: string) => void;
  onNavigateToSearch: (query: string) => void;
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
}

export default function FeedHeader({ onNavigateToProfile, onNavigateToSettings, onNavigateToUserProfile, onNavigateToSearch }: FeedHeaderProps) {
  const { user, signOut } = useAuth();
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
      if (Platform.OS === 'web') {
        alert('Failed to search for user: ' + error.message);
      } else {
        Alert.alert('Error', 'Failed to search for user: ' + error.message);
      }
    } finally {
      setIsSearching(false);
    }
  }, []);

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

  // Generate initials for profile picture placeholder
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <View className="bg-slate-800 border-b border-slate-700 py-3" style={{ zIndex: 100 }}>
      <View className="flex-row items-center justify-between px-4" style={{ zIndex: 100 }}>
        {/* Profile picture - click to go to profile */}
        <TouchableOpacity
          onPress={onNavigateToProfile}
          className="flex-row items-center relative"
        >
          <View className="w-10 h-10 rounded-full bg-teal-600 items-center justify-center overflow-hidden">
            {avatarUrl ? (
              <LazyImage
                source={{ uri: avatarUrl }}
                className="w-full h-full"
                style={{ resizeMode: 'cover' }}
              />
            ) : (
              <Text className="text-white font-bold text-sm">{initials}</Text>
            )}
          </View>
          {/* Red dot indicator for pending friend requests */}
          {hasPendingRequests && (
            <View className="absolute top-0 right-0 w-3 h-3 rounded-full bg-red-500 border-2 border-slate-800" />
          )}
        </TouchableOpacity>

        {/* Search bar */}
        <View className="flex-1 mx-4" style={{ zIndex: 100 }}>
          <View className="flex-row items-center border border-slate-600 bg-slate-900 rounded">
            <TextInput
              className="flex-1 text-base px-3 py-2 text-slate-200"
              placeholder="Search users..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
            {isSearching && (
              <Text className="text-slate-400 text-sm px-3">...</Text>
            )}
            {searchQuery.length > 0 && !isSearching && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setShowResults(false);
                }}
                className="px-3"
              >
                <Text className="text-slate-400 text-sm">✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Search results dropdown */}
          {showResults && searchQuery.length > 0 && (
            <View
              className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-600 rounded"
              style={{
                zIndex: 1000,
                maxHeight: 320,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 8,
              }}
            >
              {searchResults.length > 0 ? (
                <ScrollView
                  style={{ maxHeight: 320 }}
                  nestedScrollEnabled={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {searchResults.map((result) => {
                    const initials = (result.display_name || 'U').slice(0, 2).toUpperCase();
                    return (
                      <TouchableOpacity
                        key={result.id}
                        onPress={() => handleSelectUser(result.id)}
                        className="flex-row items-center px-3 py-3 border-b border-slate-700"
                        activeOpacity={0.7}
                      >
                        <View className="w-8 h-8 rounded-full bg-teal-600 items-center justify-center mr-3 overflow-hidden">
                          {result.avatar_url ? (
                            <LazyImage
                              source={{ uri: result.avatar_url }}
                              className="w-full h-full"
                              style={{ resizeMode: 'cover' }}
                            />
                          ) : (
                            <Text className="text-white font-bold text-xs">{initials}</Text>
                          )}
                        </View>
                        <Text className="text-slate-100 text-base">{result.display_name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : (
                <View className="px-3 py-4">
                  <Text className="text-slate-400 text-center text-sm">
                    No users found
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Logout button */}
        <TouchableOpacity
          onPress={handleSignOut}
          className="border border-teal-600 px-3 py-1"
        >
          <Text className="text-teal-400 text-sm">Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
