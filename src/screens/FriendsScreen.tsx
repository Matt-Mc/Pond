import { useMiniProfile } from '../components/MiniProfile';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Platform, ScrollView } from 'react-native';
import Avatar from '../components/Avatar';
import PersonalPonds, { PondFriend } from '../components/PersonalPonds';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';
import LoadingFrog from '../components/LoadingFrog';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function FriendsScreen({ navigation }: ScreenProps<'Friends'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const [friends, setFriends] = useState<PondFriend[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const onBack = () => navigation.goBack();
  const openProfile = useMiniProfile();

  const fetchFriends = useCallback(async () => {
    if (!user?.id) return;

    setLoadError(false);
    try {
      // Fetch accepted friendships
      const { data: friendshipData, error: friendshipError } = await supabase
        .from('friendships')
        .select(`
          id,
          user_id_1,
          user_id_2,
          created_at
        `)
        .eq('status', 'accepted')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

      if (friendshipError) throw friendshipError;

      // Extract friend IDs
      const friendIds = friendshipData.map(f =>
        f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1
      );

      if (friendIds.length > 0) {
        // Fetch profiles
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar_url')
          .in('id', friendIds);

        if (profilesError) throw profilesError;

        const relationships = new Map(friendIds.map((id, i) => [id, friendshipData[i].id]));
        setFriends((profilesData || []).map(profile => ({ ...profile, display_name: profile.display_name || 'Unnamed friend', friendshipId: relationships.get(profile.id) })));
      } else {
        setFriends([]);
      }

    } catch (error: any) {
      setLoadError(true);
      console.error('Error fetching friends:', error);
      toast.showError('Failed to load friends');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchFriends();
  }, [fetchFriends]);

  const Container = PondScreen;

  const renderItem = ({ item }: { item: PondFriend }) => (
    <TouchableOpacity
      className="flex-row items-center p-5 mb-3 bg-pond-surface rounded-2xl border border-pond-border"
      accessibilityRole="button" onPress={event => openProfile(item.id, item, event)}
    >
      <Avatar
        avatarUrl={item.avatar_url}
        displayName={item.display_name}
        size="md"
      />
      <View className="ml-3 flex-1">
        <Text className="text-pond-text font-semibold text-base">{item.display_name}</Text>
      </View>
      <Text className="text-pond-accent font-bold text-xl">→</Text>
    </TouchableOpacity>
  );

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4">
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Friends</Text>
        </TouchableOpacity>
      </View>

      {loadError && <RequestNotice message="Friends could not be loaded. Please try again." onRetry={onRefresh} busy={refreshing} />}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <LoadingFrog message="Gathering friends..." />
        </View>
      ) : friends.length > 0 ? (
        <FlatList
          ListHeaderComponent={user && <PersonalPonds key={user.id} userId={user.id} friends={friends} />}
          keyboardShouldPersistTaps="handled"
          data={friends}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 768, alignSelf: 'center' }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
          }
        />
      ) : loadError ? null : (
        <PondScrollView
          contentContainerStyle={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
          }
        >
          {user && <PersonalPonds key={user.id} userId={user.id} friends={friends} />}
          <Text className="text-4xl mb-4">🐸</Text>
          <Text className="text-pond-text text-2xl font-heading font-bold text-center mb-2">
            No friends yet
          </Text>
          <Text className="text-pond-subtext text-center text-sm mb-6">
            Connect with other frogs to see them here!
          </Text>
          <TouchableOpacity
            className="bg-pond-action px-6 py-3 rounded-full"
            onPress={() => navigation.navigate('Invites')}
          >
            <Text className="text-pond-on-accent font-bold">Invite Friends</Text>
          </TouchableOpacity>
        </PondScrollView>
      )}
    </Container>
  );
}
