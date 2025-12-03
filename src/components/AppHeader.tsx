import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { useToast } from '../lib/ToastContext';

interface AppHeaderProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToFriends: () => void;
  onNavigateToUserProfile: (userId: string) => void;
  onNavigateToSearch: (query: string) => void;
  currentScreen?: string; // Optional prop to highlight current section
  showSearch?: boolean; // Whether to show search bar (default true)
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
}

export default function AppHeader({
  onNavigateToProfile,
  onNavigateToSettings,
  onNavigateToFriends,
  onNavigateToUserProfile,
  onNavigateToSearch,
  currentScreen,
  showSearch = true
}: AppHeaderProps) {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [hasPendingRequests, setHasPendingRequests] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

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
    <View className="bg-slate-800 border-b border-slate-700 py-3" style={{ zIndex: 100 }}>
      <View className="flex-row items-center justify-between px-4" style={{ zIndex: 100 }}>
        {/* Profile picture - click to show menu */}
        <View>
          <TouchableOpacity
            onPress={() => setShowProfileMenu(!showProfileMenu)}
            className="flex-row items-center relative"
          >
            <Avatar avatarUrl={avatarUrl} displayName={displayName} size="sm" />
            {/* Red dot indicator for pending friend requests */}
            {hasPendingRequests && (
              <View className="absolute top-0 right-0 w-3 h-3 rounded-full bg-red-500 border-2 border-slate-800" />
            )}
          </TouchableOpacity>

          {/* Profile dropdown menu */}
          {showProfileMenu && (
            <View
              className="absolute top-full left-0 mt-2 bg-slate-800 border border-slate-600 rounded min-w-[200px]"
              style={{
                zIndex: 1000,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 8,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  setShowProfileMenu(false);
                  onNavigateToProfile();
                }}
                className={`px-4 py-3 border-b border-slate-700 ${currentScreen === 'profile' ? 'bg-slate-700' : ''}`}
                activeOpacity={0.7}
              >
                <Text className={`text-base ${currentScreen === 'profile' ? 'text-teal-400 font-semibold' : 'text-slate-100'}`}>
                  Profile
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowProfileMenu(false);
                  onNavigateToFriends();
                }}
                className={`px-4 py-3 border-b border-slate-700 flex-row items-center justify-between ${currentScreen === 'friends' ? 'bg-slate-700' : ''}`}
                activeOpacity={0.7}
              >
                <Text className={`text-base ${currentScreen === 'friends' ? 'text-teal-400 font-semibold' : 'text-slate-100'}`}>
                  Friends
                </Text>
                {hasPendingRequests && (
                  <View className="w-2 h-2 rounded-full bg-red-500" />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowProfileMenu(false);
                  onNavigateToSettings();
                }}
                className={`px-4 py-3 ${currentScreen === 'settings' ? 'bg-slate-700' : ''}`}
                activeOpacity={0.7}
              >
                <Text className={`text-base ${currentScreen === 'settings' ? 'text-teal-400 font-semibold' : 'text-slate-100'}`}>
                  Settings
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Search bar */}
        {showSearch && (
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
                      return (
                        <TouchableOpacity
                          key={result.id}
                          onPress={() => handleSelectUser(result.id)}
                          className="flex-row items-center px-3 py-3 border-b border-slate-700"
                          activeOpacity={0.7}
                        >
                          <Avatar avatarUrl={result.avatar_url} displayName={result.display_name || 'U'} size="xs" className="mr-3" />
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
        )}

        {/* If search is hidden, add a spacer */}
        {!showSearch && <View className="flex-1" />}

        {/* Logout button */}
        <TouchableOpacity
          onPress={handleSignOut}
          className="bg-pond-accent px-4 py-2 rounded-full hover:bg-pond-accent-hover transition-colors shadow-md"
        >
          <Text className="text-white text-sm font-medium">Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
