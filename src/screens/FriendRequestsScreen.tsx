import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '../components/Avatar';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';
import { getFriendsCount } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';

interface FriendRequestsScreenProps {
  onBack: () => void;
}

interface FriendRequest {
  id: string;
  requester_id: string;
  user_id_1: string;
  user_id_2: string;
  created_at: string;
  profile?: Profile;
}

export default function FriendRequestsScreen({ onBack }: FriendRequestsScreenProps) {
  const { user } = useAuth();
  const toast = useToast();
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [myFriendsCount, setMyFriendsCount] = useState(0);
  const MAX_FRIENDS = 100;

  const fetchMyFriendsCount = useCallback(async () => {
    if (!user) return;

    try {
      const count = await getFriendsCount(user.id);
      setMyFriendsCount(count);
    } catch (error: any) {
      console.error('Error fetching my friends count:', error);
    }
  }, [user]);

  const fetchPendingRequests = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch pending friendships where user is NOT the requester
      const { data: friendshipsData, error: friendshipsError } = await supabase
        .from('friendships')
        .select('*')
        .eq('status', 'pending')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`)
        .neq('requester_id', user.id);

      if (friendshipsError) {
        throw friendshipsError;
      }

      // Get requester IDs
      const requesterIds = friendshipsData?.map(f => f.requester_id) || [];

      // Fetch profiles for requesters
      let profilesData = [];
      if (requesterIds.length > 0) {
        const { data, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', requesterIds);

        if (profilesError) {
          throw profilesError;
        }

        profilesData = data || [];
      }

      // Map profiles to requests
      const requestsWithProfiles = friendshipsData?.map(request => ({
        ...request,
        profile: profilesData?.find(profile => profile.id === request.requester_id),
      })) || [];

      setRequests(requestsWithProfiles as FriendRequest[]);
    } catch (error: any) {
      console.error('Error fetching friend requests:', error);
      toast.showError('Failed to load friend requests: ' + error.message);
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    const loadData = async () => {
      try {
        await Promise.all([
          fetchPendingRequests(),
          fetchMyFriendsCount(),
        ]);
      } catch (error) {
        console.error('Error loading friend requests data:', error);
      }
    };

    if (user) {
      loadData();
    }
  }, [user, fetchPendingRequests, fetchMyFriendsCount]);

  const handleAccept = async (requestId: string, userId1: string, userId2: string) => {
    try {
      // Check if current user is at friend cap before accepting
      if (myFriendsCount >= MAX_FRIENDS) {
        toast.showWarning(`You've reached the friend limit of ${MAX_FRIENDS}. Remove some friends to add new ones.`);
        return;
      }

      const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', requestId);

      if (error) throw error;

      // Remove from local state and update friend count
      setRequests(prev => prev.filter(req => req.id !== requestId));
      setMyFriendsCount(prev => prev + 1);

      toast.showSuccess('Friend request accepted!');
    } catch (error: any) {
      console.error('Error accepting friend request:', error);
      toast.showError('Failed to accept friend request: ' + error.message);
    }
  };

  const handleDeny = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', requestId);

      if (error) throw error;

      // Remove from local state
      setRequests(prev => prev.filter(req => req.id !== requestId));
    } catch (error: any) {
      console.error('Error denying friend request:', error);
      toast.showError('Failed to deny friend request: ' + error.message);
    }
  };

  const formatTimestamp = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) {
      return 'Just now';
    } else if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-2xl font-serif font-bold text-pond-text mb-6">Friend Requests</Text>

          {loading ? (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                Loading requests...
              </Text>
            </View>
          ) : requests.length > 0 ? (
            requests.map((request) => {
              const displayName = request.profile?.display_name || 'User';

              return (
                <View
                  key={request.id}
                  className="mb-4 p-4 bg-pond-surface border border-pond-sand/50 rounded-3xl shadow-sm flex-row items-center justify-between"
                >
                  <View className="flex-row items-center flex-1">
                    <Avatar avatarUrl={request.profile?.avatar_url} displayName={displayName} size="md" className="mr-3" />
                    <View className="flex-1">
                      <Text className="text-pond-text font-serif font-semibold text-base">
                        {displayName}
                      </Text>
                      <Text className="text-pond-subtext text-sm">
                        {formatTimestamp(request.created_at)}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => handleDeny(request.id)}
                      className="border border-pond-sand px-3 py-2 rounded-full"
                    >
                      <Text className="text-pond-text text-sm">Deny</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleAccept(request.id, request.user_id_1, request.user_id_2)}
                      className="bg-pond-accent border border-pond-accent px-3 py-2 rounded-full"
                    >
                      <Text className="text-white text-sm font-semibold">Accept</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          ) : (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                No pending friend requests
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
