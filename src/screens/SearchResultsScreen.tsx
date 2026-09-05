import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform } from 'react-native';
import Avatar from '../components/Avatar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
  bio?: string;
}

export default function SearchResultsScreen({ navigation, route }: ScreenProps<'SearchResults'>) {
  const { query: searchQuery } = route.params;
  const { palette, motionScale } = usePondTheme();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);

  const onBack = () => navigation.goBack();
  const onNavigateToUserProfile = (userId: string) => navigation.navigate('UserProfile', { userId });

  const performSearch = useCallback(async () => {
    if (!searchQuery?.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(false);

    try {
      // Case-insensitive partial match search for display_name
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, bio')
        .ilike('display_name', `%${searchQuery.trim()}%`)
        .order('display_name', { ascending: true });

      if (error) {
        throw error;
      }

      // Sort by relevance (exact match first, then starts with, then contains)
      const sortedResults = (data || []).sort((a, b) => {
        const aName = a.display_name?.toLowerCase() || '';
        const bName = b.display_name?.toLowerCase() || '';
        const query = searchQuery.toLowerCase().trim();

        // Exact match
        if (aName === query && bName !== query) return -1;
        if (bName === query && aName !== query) return 1;

        // Starts with query
        const aStarts = aName.startsWith(query);
        const bStarts = bName.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (bStarts && !aStarts) return 1;

        // Alphabetical
        return aName.localeCompare(bName);
      });

      setResults(sortedResults);
    } catch (error: any) {
      setLoadError(true);
      console.error('Error searching for users:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    performSearch();
  }, [performSearch]);

  const handleUserPress = (userId: string) => {
    onNavigateToUserProfile(userId);
  };

  const Container = PondScreen;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Feed</Text>
        </TouchableOpacity>
      </View>

      <PondScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-3xl font-heading font-bold text-pond-text mb-2">
            Search Results
          </Text>
          <Text className="text-pond-subtext text-base mb-6">
            Searching for "{searchQuery}"
          </Text>

          {loadError && <RequestNotice message="Search is taking a moment. Please try again." onRetry={performSearch} busy={loading} />}
          {loading ? (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                Searching...
              </Text>
            </View>
          ) : results.length > 0 ? (
            results.map((result) => {
              const displayName = result.display_name || 'User';

              return (
                <Pressable
                  key={result.id}
                  onPress={() => handleUserPress(result.id)}
                  className="mb-4 p-4 bg-pond-surface border border-pond-sand/50 rounded-3xl shadow-soft-xs"
                >
                  {({ pressed, hovered }: any) => (
                    <View className="flex-row items-center">
                      <Avatar
                        avatarUrl={result.avatar_url}
                        displayName={displayName}
                        size="md"
                        className="mr-3"
                        style={{ transform: [{ scale: motionScale && (pressed || hovered) ? 1.025 : 1 }] }}
                      />
                      <View className="flex-1">
                        <Text
                          className="font-heading font-semibold text-base"
                          style={{
                            color: pressed || hovered ? palette.accent : palette.text,
                            textDecorationLine: pressed || hovered ? 'underline' : 'none',
                          }}
                        >
                          {displayName}
                        </Text>
                        {result.bio && (
                          <Text className="text-pond-subtext text-sm" numberOfLines={2}>
                            {result.bio}
                          </Text>
                        )}
                      </View>
                    </View>
                  )}
                </Pressable>
              );
            })
          ) : loadError ? null : (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                No users found matching "{searchQuery}"
              </Text>
            </View>
          )}
        </View>
      </PondScrollView>
    </Container>
  );
}
