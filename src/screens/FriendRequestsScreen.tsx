import { useMiniProfile } from '../components/MiniProfile';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Platform, ScrollView } from 'react-native';
import Avatar from '../components/Avatar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { acceptFriendRequest, cancelFriendRequest } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';
import LoadingFrog from '../components/LoadingFrog';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function FriendRequestsScreen({ navigation }: ScreenProps<'FriendRequests'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const [requests, setRequests] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const onBack = () => navigation.goBack();
  const openProfile = useMiniProfile();

  const fetchFriendRequests = useCallback(async () => {
    if (!user?.id) return;

    setLoadError(false);
    try {
      // Fetch pending requests with requester profiles
      // We only want requests where current user is user_id_2 (receiver)
      // user_id_1 is the sender (requester)
      const { data: requestData, error: requestError } = await supabase
        .from('friendships')
        .select(`
          id,
          created_at,
          requester_id,
          user_id_1,
          user_id_2
        `)
        .eq('status', 'pending')
        .neq('requester_id', user.id)
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (requestError) throw requestError;

      // Now fetch profiles for the requesters
      if (requestData && requestData.length > 0) {
        const requesterIds = requestData.map(r => r.requester_id);
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar_url')
          .in('id', requesterIds);

        if (profilesError) throw profilesError;

        // Merge data
        const mergedData = requestData.map(r => ({
          ...r,
          profile: profilesData?.find(p => p.id === r.requester_id)
        }));
        setRequests(mergedData);
      } else {
        setRequests([]);
      }

    } catch (error: any) {
      setLoadError(true);
      console.error('Error fetching friend requests:', error);
      toast.showError('Failed to load friend requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    fetchFriendRequests();
  }, [fetchFriendRequests]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchFriendRequests();
  }, [fetchFriendRequests]);

  const handleAccept = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      const success = await acceptFriendRequest(requestId);
      if (success) {
        toast.showSuccess('Friend request accepted');
        setRequests(prev => prev.filter(r => r.id !== requestId));
      } else {
        toast.showError('Failed to accept request');
      }
    } catch (error) {
      console.error('Error accepting request:', error);
      toast.showError('Failed to accept request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      // Declining is effectively cancelling/deleting the request
      const success = await cancelFriendRequest(requestId);
      if (success) {
        toast.showInfo('Request declined');
        setRequests(prev => prev.filter(r => r.id !== requestId));
      } else {
        toast.showError('Failed to decline request');
      }
    } catch (error) {
      console.error('Error declining request:', error);
      toast.showError('Failed to decline request');
    } finally {
      setProcessingId(null);
    }
  };

  const Container = PondScreen;

  const renderItem = ({ item }: { item: any }) => (
    <View className="flex-row items-center justify-between py-4 border-b border-pond-sand/30">
      <TouchableOpacity
        className="flex-row items-center flex-1"
        accessibilityRole="button" onPress={event => openProfile(item.requester_id, item.profile, event)}
      >
        <Avatar
          avatarUrl={item.profile?.avatar_url}
          displayName={item.profile?.display_name}
          size="md"
        />
        <View className="ml-3 flex-1">
          <Text className="text-pond-text font-semibold text-base" numberOfLines={1}>
            {item.profile?.display_name || 'Unknown User'}
          </Text>
          <Text className="text-pond-subtext text-xs">
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
      </TouchableOpacity>

      <View className="flex-row ">
        <TouchableOpacity
          onPress={() => handleDecline(item.id)}
          disabled={processingId === item.id}
          className="bg-pond-surface border border-pond-sand px-3 py-2 rounded-full mr-2"
        >
          <Text className="text-pond-text font-medium text-xs">Decline</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => handleAccept(item.id)}
          disabled={processingId === item.id}
          className="bg-pond-action px-3 py-2 rounded-full"
        >
          <Text className="text-pond-on-accent font-medium text-xs">Accept</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4">
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Friend Requests</Text>
        </TouchableOpacity>
      </View>

      {loadError && <RequestNotice message="Friend requests could not be loaded. Please try again." onRetry={onRefresh} busy={refreshing} />}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <LoadingFrog message="Checking mailbox..." />
        </View>
      ) : requests.length > 0 ? (
        <FlatList
          data={requests}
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
          <Text className="text-4xl mb-4">📭</Text>
          <Text className="text-pond-text text-2xl font-heading font-bold text-center mb-2">
            No pending requests
          </Text>
          <Text className="text-pond-subtext text-center">
            You don't have any friend requests at the moment.
          </Text>
        </PondScrollView>
      )}
    </Container>
  );
}
