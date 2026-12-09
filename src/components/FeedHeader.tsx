import React, { useState, useEffect, useCallback } from 'react';
import { GestureResponderEvent, View, Text, ScrollView } from 'react-native';
import { useMiniProfile } from './MiniProfile';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { useToast } from '../lib/ToastContext';
import NotificationBell from './NotificationBell';
import { Button, ButtonText, HeaderSearchInput, InputField, Pressable } from './ui';

type SearchResult = { id: string; display_name: string; avatar_url?: string };

export default function FeedHeader({ onNavigateToSearch, onNavigateToNotifications }: {
  onNavigateToSettings: () => void;
  onNavigateToSearch: (query: string) => void;
  onNavigateToNotifications: () => void;
}) {
  const openProfile = useMiniProfile();
  const { user, profile, signOut } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  const search = useCallback(async (raw: string) => {
    const q = raw.trim();
    if (!q) { setResults([]); setOpen(false); return; }
    setSearching(true);
    try {
      const { data, error } = await supabase.from('profiles').select('id, display_name, avatar_url').ilike('display_name', `%${q}%`).limit(10);
      if (error) throw error;
      setResults(data || []); setOpen(true);
    } catch (e: any) {
      console.error('Error searching for user:', e);
      toast.showError('Failed to search for user: ' + e.message);
    } finally { setSearching(false); }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => void search(query), 300);
    return () => clearTimeout(t);
  }, [query, search]);

  const clear = () => { setQuery(''); setResults([]); setOpen(false); };
  const onSelect = (r: SearchResult, e: GestureResponderEvent) => { openProfile(r.id, r, e); clear(); };
  const displayName = profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';

  return (
    <View className="pond-header bg-pond-header border-b border-pond-border py-3" style={{ zIndex: 100 }}>
      <View className="flex-row items-center justify-between px-4 w-full max-w-3xl mx-auto" style={{ zIndex: 100 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={e => user && openProfile(user.id, profile || undefined, e)} className="flex-row items-center relative">
          <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="sm" />
        </Pressable>

        <View className="flex-1 mx-2 sm:mx-4" style={{ zIndex: 100 }}>
          <HeaderSearchInput variant="rounded" size="md" className="px-4">
            <InputField
              className="text-base text-pond-text placeholder:text-pond-subtext"
              aria-label="Search users" placeholder="Search users..."
              value={query} onChangeText={setQuery} returnKeyType="search"
              onSubmitEditing={() => { if (query.trim()) { setOpen(false); onNavigateToSearch(query.trim()); } }}
            />
          </HeaderSearchInput>
          {searching && <Text className="text-pond-on-header text-sm px-2 mt-1">...</Text>}
          {query.length > 0 && !searching && (
            <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="Clear search" className="pond-header-control-on-surface absolute right-4 top-3">
              <Text className="text-pond-text text-sm">✕</Text>
            </Pressable>
          )}
          {open && query.length > 0 && (
            <View className="pond-header-control-on-surface absolute top-full left-0 right-0 mt-2 bg-pond-surface border border-pond-border-light rounded-2xl shadow-soft-md overflow-hidden" style={{ zIndex: 1000, maxHeight: 320 }}>
              {results.length ? (
                <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                  {results.map(r => (
                    <Pressable key={r.id} accessibilityRole="button" onPress={e => onSelect(r, e)} className="flex-row items-center px-4 py-3 border-b border-pond-sand-subtle last:border-0 hover:bg-pond-surface-muted transition-colors duration-gentle">
                      <Avatar avatarUrl={r.avatar_url} displayName={r.display_name || 'U'} size="xs" className="mr-1 sm:mr-3" />
                      <Text className="text-pond-text text-base font-medium">{r.display_name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : (
                <View className="px-4 py-4"><Text className="text-pond-subtext text-center text-sm">No users found</Text></View>
              )}
            </View>
          )}
        </View>

        <View className="flex-row items-center">
          <NotificationBell onPress={onNavigateToNotifications} className="mr-3" />
          <Button onPress={() => void signOut().catch(e => console.error('Sign out error:', e.message))} size="sm" className="rounded-full border border-pond-on-header bg-pond-header">
            <ButtonText className="text-sm font-medium text-pond-on-header">Logout</ButtonText>
          </Button>
        </View>
      </View>
    </View>
  );
}
