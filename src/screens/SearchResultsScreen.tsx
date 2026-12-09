import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useMiniProfile } from '../components/MiniProfile';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import { BackHeader } from '../components/ui';
import { supabase } from '../lib/supabase';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

type SearchResult = { id: string; display_name: string; avatar_url?: string; bio?: string };

export default function SearchResultsScreen({ navigation, route }: ScreenProps<'SearchResults'>) {
  const { query: searchQuery } = route.params;
  const { palette, motionScale } = usePondTheme();
  const openProfile = useMiniProfile();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);

  const performSearch = useCallback(async () => {
    const q = searchQuery?.trim();
    if (!q) { setResults([]); setLoading(false); return; }
    setLoading(true); setLoadError(false);
    try {
      const { data, error } = await supabase.from('profiles').select('id, display_name, avatar_url, bio').ilike('display_name', `%${q}%`).order('display_name', { ascending: true });
      if (error) throw error;
      const lower = q.toLowerCase();
      const rank = (name: string) => name === lower ? 0 : name.startsWith(lower) ? 1 : 2;
      setResults((data || []).sort((a, b) => {
        const an = (a.display_name || '').toLowerCase(), bn = (b.display_name || '').toLowerCase();
        return rank(an) - rank(bn) || an.localeCompare(bn);
      }));
    } catch (e) { setLoadError(true); console.error('Error searching for users:', e); }
    finally { setLoading(false); }
  }, [searchQuery]);

  useEffect(() => { void performSearch(); }, [performSearch]);

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Back to Feed" onBack={() => navigation.goBack()} />
      <PondScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-3xl font-heading font-bold text-pond-text mb-2">Search Results</Text>
          <Text className="text-pond-subtext text-base mb-6">Searching for "{searchQuery}"</Text>
          {loadError && <RequestNotice message="Search is taking a moment. Please try again." onRetry={performSearch} busy={loading} />}
          {loading ? (
            <View className="py-8"><Text className="text-pond-subtext text-center text-base">Searching...</Text></View>
          ) : results.length ? results.map(r => {
            const name = r.display_name || 'User';
            return (
              <Pressable key={r.id} accessibilityRole="button" onPress={e => openProfile(r.id, r, e)} className="mb-4 p-4 bg-pond-surface border border-pond-sand/50 rounded-3xl shadow-soft-xs">
                {({ pressed, hovered }: any) => (
                  <View className="flex-row items-center">
                    <Avatar avatarUrl={r.avatar_url} displayName={name} size="md" className="mr-3" style={{ transform: [{ scale: motionScale && (pressed || hovered) ? 1.025 : 1 }] }} />
                    <View className="flex-1">
                      <Text className="font-heading font-semibold text-base" style={{ color: pressed || hovered ? palette.accent : palette.text, textDecorationLine: pressed || hovered ? 'underline' : 'none' }}>{name}</Text>
                      {r.bio && <Text className="text-pond-subtext text-sm" numberOfLines={2}>{r.bio}</Text>}
                    </View>
                  </View>
                )}
              </Pressable>
            );
          }) : loadError ? null : (
            <View className="py-8"><Text className="text-pond-subtext text-center text-base">No users found matching "{searchQuery}"</Text></View>
          )}
        </View>
      </PondScrollView>
    </PondScreen>
  );
}
