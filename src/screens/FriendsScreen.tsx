import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useMiniProfile } from '../components/MiniProfile';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import PersonalPonds, { PondFriend } from '../components/PersonalPonds';
import LoadingFrog from '../components/LoadingFrog';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function FriendsScreen({ navigation }: ScreenProps<'Friends'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const openProfile = useMiniProfile();
  const [friends, setFriends] = useState<PondFriend[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFriends = useCallback(async () => {
    if (!user?.id) return;
    setLoadError(false);
    try {
      const { data: rows, error } = await supabase
        .from('friendships').select('id, user_id_1, user_id_2, created_at')
        .eq('status', 'accepted').or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);
      if (error) throw error;
      const ids = rows.map(f => (f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1));
      if (ids.length) {
        const { data: profiles, error: pe } = await supabase.from('profiles').select('id, display_name, avatar_url').in('id', ids);
        if (pe) throw pe;
        const rels = new Map(ids.map((id, i) => [id, rows[i].id]));
        setFriends((profiles || []).map(p => ({ ...p, display_name: p.display_name || 'Unnamed friend', friendshipId: rels.get(p.id) })));
      } else setFriends([]);
    } catch (e) {
      setLoadError(true);
      console.error('Error fetching friends:', e);
      toast.showError('Failed to load friends');
    } finally { setLoading(false); setRefreshing(false); }
  }, [user?.id, toast]);

  useEffect(() => { void fetchFriends(); }, [fetchFriends]);
  const onRefresh = useCallback(() => { setRefreshing(true); void fetchFriends(); }, [fetchFriends]);

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Friends" onBack={() => navigation.goBack()} />
      {loadError && <RequestNotice message="Friends could not be loaded. Please try again." onRetry={onRefresh} busy={refreshing} />}
      {loading ? (
        <View className="flex-1 items-center justify-center"><LoadingFrog message="Gathering friends..." /></View>
      ) : friends.length ? (
        <FlatList
          ListHeaderComponent={user && <PersonalPonds key={user.id} userId={user.id} friends={friends} />}
          keyboardShouldPersistTaps="handled"
          data={friends}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 768, alignSelf: 'center' }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />}
          renderItem={({ item }) => (
            <TouchableOpacity className="flex-row items-center p-5 mb-3 bg-pond-surface rounded-2xl border border-pond-border" accessibilityRole="button" onPress={e => openProfile(item.id, item, e)}>
              <Avatar avatarUrl={item.avatar_url} displayName={item.display_name} size="md" />
              <View className="ml-3 flex-1"><Text className="text-pond-text font-semibold text-base">{item.display_name}</Text></View>
              <Text className="text-pond-accent font-bold text-xl">→</Text>
            </TouchableOpacity>
          )}
        />
      ) : loadError ? null : (
        <PondScrollView contentContainerStyle={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />}>
          {user && <PersonalPonds key={user.id} userId={user.id} friends={friends} />}
          <Text className="text-4xl mb-4">🐸</Text>
          <Text className="text-pond-text text-2xl font-heading font-bold text-center mb-2">No friends yet</Text>
          <Text className="text-pond-subtext text-center text-sm mb-6">Connect with other frogs to see them here!</Text>
          <TouchableOpacity className="bg-pond-action px-6 py-3 rounded-full" onPress={() => navigation.navigate('Invites')}>
            <Text className="text-pond-on-accent font-bold">Invite Friends</Text>
          </TouchableOpacity>
        </PondScrollView>
      )}
    </PondScreen>
  );
}