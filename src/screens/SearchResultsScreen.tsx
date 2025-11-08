import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform } from 'react-native';
import LazyImage from '../components/LazyImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

interface SearchResultsScreenProps {
  searchQuery: string;
  onBack: () => void;
  onNavigateToUserProfile: (userId: string) => void;
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
  bio?: string;
}

export default function SearchResultsScreen({ searchQuery, onBack, onNavigateToUserProfile }: SearchResultsScreenProps) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  const performSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);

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

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header with back button */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back to Feed</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-2xl font-bold text-slate-100 mb-2">
            Search Results
          </Text>
          <Text className="text-slate-400 text-base mb-6">
            Searching for "{searchQuery}"
          </Text>

          {loading ? (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base">
                Searching...
              </Text>
            </View>
          ) : results.length > 0 ? (
            results.map((result) => {
              const displayName = result.display_name || 'User';
              const initials = displayName.slice(0, 2).toUpperCase();

              return (
                <Pressable
                  key={result.id}
                  onPress={() => handleUserPress(result.id)}
                  className="mb-4 pb-4 border-b border-slate-700"
                >
                  {({ pressed, hovered }) => (
                    <View className="flex-row items-center">
                      <View
                        className="w-12 h-12 rounded-full bg-teal-600 items-center justify-center mr-3 overflow-hidden"
                        style={{ transform: [{ scale: pressed || hovered ? 1.1 : 1 }] }}
                      >
                        {result.avatar_url ? (
                          <LazyImage
                            source={{ uri: result.avatar_url }}
                            className="w-full h-full"
                            style={{ resizeMode: 'cover' }}
                          />
                        ) : (
                          <Text className="text-white font-bold text-base">{initials}</Text>
                        )}
                      </View>
                      <View className="flex-1">
                        <Text
                          className="font-semibold text-base"
                          style={{
                            color: pressed || hovered ? '#5eead4' : '#f1f5f9',
                            textDecorationLine: pressed || hovered ? 'underline' : 'none',
                          }}
                        >
                          {displayName}
                        </Text>
                        {result.bio && (
                          <Text className="text-slate-400 text-sm" numberOfLines={2}>
                            {result.bio}
                          </Text>
                        )}
                      </View>
                    </View>
                  )}
                </Pressable>
              );
            })
          ) : (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base">
                No users found matching "{searchQuery}"
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
