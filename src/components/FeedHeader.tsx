import React, { useState, useEffect, useCallback } from 'react';
import { GestureResponderEvent, View, Text, ScrollView, Platform } from 'react-native';
import { useMiniProfile } from './MiniProfile';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { useToast } from '../lib/ToastContext';
import NotificationBell from './NotificationBell';
import { getUnreadCount } from '../lib/notifications';
import { Button, ButtonText } from '../../components/ui/button';
import { Input, InputField } from '../../components/ui/input';
import { Pressable } from '../../components/ui/pressable';

// Enable LayoutAnimation for Android
// if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
//   UIManager.setLayoutAnimationEnabledExperimental(true);
// }

interface FeedHeaderProps {
  onNavigateToSettings: () => void;
  onNavigateToSearch: (query: string) => void;
  onNavigateToNotifications: () => void;
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
}

export default function FeedHeader({ onNavigateToSettings, onNavigateToSearch, onNavigateToNotifications }: FeedHeaderProps) {
  const openProfile = useMiniProfile();
  const { user, profile, signOut } = useAuth();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState('');

  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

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

  const handleSelectUser = (result: SearchResult, event: GestureResponderEvent) => {
    openProfile(result.id, result, event);
    setSearchQuery('');
    setSearchResults([]);
    setShowResults(false);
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
  const displayName = profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';

  return (
    <View className="pond-header bg-pond-header border-b border-pond-border py-3" style={{ zIndex: 100 }}>
      {/* Top Bar content */}
      <View className="flex-row items-center justify-between px-4 w-full max-w-3xl mx-auto" style={{ zIndex: 100 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="My profile"
          onPress={event => { if (user) openProfile(user.id, profile || undefined, event); }}
          className="flex-row items-center relative"
        >
          <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="sm" />
        </Pressable>

        {/* Search bar */}
        <View className="flex-1 mx-2 sm:mx-4" style={{ zIndex: 100 }}>
          <Input
            variant="rounded"
            size="md"
            className="border-pond-border bg-pond-surface-muted data-[focus=true]:bg-pond-surface px-4"
          >
            <InputField
              className="text-base text-pond-text placeholder:text-pond-subtext"
              aria-label="Search users"
              placeholder="Search users..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
          </Input>
          {isSearching && (
            <Text className="text-pond-on-header text-sm px-2 mt-1">...</Text>
          )}
          {searchQuery.length > 0 && !isSearching && (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setSearchResults([]);
                setShowResults(false);
              }}
              accessibilityRole="button" accessibilityLabel="Clear search"
              className="pond-header-control-on-surface absolute right-4 top-3"
            >
              <Text className="text-pond-text text-sm">✕</Text>
            </Pressable>
          )}

          {/* Search results dropdown */}
          {showResults && searchQuery.length > 0 && (
            <View
              className="pond-header-control-on-surface absolute top-full left-0 right-0 mt-2 bg-pond-surface border border-pond-border-light rounded-2xl shadow-soft-md overflow-hidden"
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
                      <Pressable
                        key={result.id}
                        accessibilityRole="button" onPress={event => handleSelectUser(result, event)}
                        className="flex-row items-center px-4 py-3 border-b border-pond-sand-subtle last:border-0 hover:bg-pond-surface-muted transition-colors duration-gentle"
                      >
                        <Avatar avatarUrl={result.avatar_url} displayName={result.display_name || 'U'} size="xs" className="mr-1 sm:mr-3" />
                        <Text className="text-pond-text text-base font-medium">{result.display_name}</Text>
                      </Pressable>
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
          <Button
            onPress={handleSignOut}
            size="sm"
            action="default"
            className="rounded-full border border-pond-on-header bg-pond-header data-[hover=true]:bg-pond-header data-[active=true]:bg-pond-header"
          >
            <ButtonText className="text-sm font-medium text-pond-on-header data-[hover=true]:underline data-[active=true]:underline">Logout</ButtonText>
          </Button>
        </View>
      </View>
    </View>
  );
}
