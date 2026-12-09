import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useMiniProfile } from '../components/MiniProfile';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import LoadingFrog from '../components/LoadingFrog';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { acceptFriendRequest, cancelFriendRequest } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function FriendRequestsScreen({ navigation }: ScreenProps<'FriendRequests'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const openProfile = useMiniProfile();
  const [requests, setRequests] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    if (!user?.id) return;
    setLoadError(false);
    try {
      const { data: rows, error } = await supabase
        .from('friendships').select('id, created_at, requester_id, user_id_1, user_id_2')
        .eq('status', 'pending').neq('requester_id', user.id)
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`).order('created_at', { ascending: false });
      if (error) throw error;
      if (rows?.length) {
        const { data: profiles, error: pe } = await supabase.from('profiles').select('id, display_name, avatar_url').in('id', rows.map(r => r.requester_id));
        if (pe) throw pe;
        const byId = new Map((profiles || []).map(p => [p.id, p]));
        setRequests(rows.map(r => ({ ...r, profile: byId.get(r.requester_id) })));
      } else setRequests([]);
    } catch (e) {
      setLoadError(true);
      console.error('Error fetching friend requests:', e);
      toast.showError('Failed to load friend requests');
    } finally { setLoading(false); setRefreshing(false); }
  }, [user?.id, toast]);

  useEffect(() => { void fetchRequests(); }, [fetchRequests]);
  const onRefresh = useCallback(() => { setRefreshing(true); void fetchRequests(); }, [fetchRequests]);

  const handleAction = async (id: string, accept: boolean) => {
    setProcessingId(id);
    try {
      const ok = await (accept ? acceptFriendRequest(id) : cancelFriendRequest(id));
      if (ok) {
        accept ? toast.showSuccess('Friend request accepted') : toast.showInfo('Request declined');
        setRequests(prev => prev.filter(r => r.id !== id));
      } else toast.showError(accept ? 'Failed to accept request' : 'Failed to decline request');
    } catch (e) {
      console.error(accept ? 'Error accepting request:' : 'Error declining request:', e);
      toast.showError(accept ? 'Failed to accept request' : 'Failed to decline request');
    } finally { setProcessingId(null); }
  };

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Friend Requests" onBack={() => navigation.goBack()} />
      {loadError && <RequestNotice message="Friend requests could not be loaded. Please try again." onRetry={onRefresh} busy={refreshing} />}
      {loading ? (
        <View className="flex-1 items-center justify-center"><LoadingFrog message="Checking mailbox..." /></View>
      ) : requests.length ? (
        <FlatList
          data={requests}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 768, alignSelf: 'center' }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />}
          renderItem={({ item }) => (
            <View className="flex-row items-center justify-between py-4 border-b border-pond-sand/30">
              <TouchableOpacity className="flex-row items-center flex-1" accessibilityRole="button" onPress={e => openProfile(item.requester_id, item.profile, e)}>
                <Avatar avatarUrl={item.profile?.avatar_url} displayName={item.profile?.display_name} size="md" />
                <View className="ml-3 flex-1">
                  <Text className="text-pond-text font-semibold text-base" numberOfLines={1}>{item.profile?.display_name || 'Unknown User'}</Text>
                  <Text className="text-pond-subtext text-xs">{new Date(item.created_at).toLocaleDateString()}</Text>
                </View>
              </TouchableOpacity>
              <View className="flex-row">
                <TouchableOpacity onPress={() => void handleAction(item.id, false)} disabled={processingId === item.id} className="bg-pond-surface border border-pond-sand px-3 py-2 rounded-full mr-2">
                  <Text className="text-pond-text font-medium text-xs">Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => void handleAction(item.id, true)} disabled={processingId === item.id} className="bg-pond-action px-3 py-2 rounded-full">
                  <Text className="text-pond-on-accent font-medium text-xs">Accept</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      ) : loadError ? null : (
        <PondScrollView contentContainerStyle={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />}>
          <Text className="text-4xl mb-4">📭</Text>
          <Text className="text-pond-text text-2xl font-heading font-bold text-center mb-2">No pending requests</Text>
          <Text className="text-pond-subtext text-center">You don't have any friend requests at the moment.</Text>
        </PondScrollView>
      )}
    </PondScreen>
  );
}