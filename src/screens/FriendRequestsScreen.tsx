import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';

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
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [myFriendsCount, setMyFriendsCount] = useState(0);
  const MAX_FRIENDS = 100;

  useEffect(() => {
    fetchPendingRequests();
    fetchMyFriendsCount();
  }, [user]);

  const fetchMyFriendsCount = async () => {
    if (!user) return;

    try {
      // Count my accepted friendships
      // Using two separate queries and combining them to ensure accurate count
      const { data: friendships1, error: error1 } = await supabase
        .from('friendships')
        .select('id')
        .eq('status', 'accepted')
        .eq('user_id_1', user.id);

      const { data: friendships2, error: error2 } = await supabase
        .from('friendships')
        .select('id')
        .eq('status', 'accepted')
        .eq('user_id_2', user.id);

      if (error1) throw error1;
      if (error2) throw error2;

      const totalCount = (friendships1?.length || 0) + (friendships2?.length || 0);
      setMyFriendsCount(totalCount);
    } catch (error: any) {
      console.error('Error fetching my friends count:', error);
    }
  };

  const fetchPendingRequests = async () => {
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
      if (Platform.OS === 'web') {
        alert('Failed to load friend requests: ' + error.message);
      } else {
        Alert.alert('Error', 'Failed to load friend requests: ' + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (requestId: string, userId1: string, userId2: string) => {
    try {
      // Check if current user is at friend cap before accepting
      if (myFriendsCount >= MAX_FRIENDS) {
        if (Platform.OS === 'web') {
          alert(`You've reached the friend limit of ${MAX_FRIENDS}. Remove some friends to add new ones.`);
        } else {
          Alert.alert('Friend Limit Reached', `You've reached the friend limit of ${MAX_FRIENDS}. Remove some friends to add new ones.`);
        }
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

      if (Platform.OS === 'web') {
        alert('Friend request accepted!');
      }
    } catch (error: any) {
      console.error('Error accepting friend request:', error);
      if (Platform.OS === 'web') {
        alert('Failed to accept friend request: ' + error.message);
      } else {
        Alert.alert('Error', 'Failed to accept friend request: ' + error.message);
      }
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
      if (Platform.OS === 'web') {
        alert('Failed to deny friend request: ' + error.message);
      } else {
        Alert.alert('Error', 'Failed to deny friend request: ' + error.message);
      }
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
    <Container className="flex-1 bg-slate-900">
      {/* Header with back button */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-2xl font-bold text-slate-100 mb-6">Friend Requests</Text>

          {loading ? (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base">
                Loading requests...
              </Text>
            </View>
          ) : requests.length > 0 ? (
            requests.map((request) => {
              const displayName = request.profile?.display_name || 'User';
              const initials = displayName.slice(0, 2).toUpperCase();

              return (
                <View
                  key={request.id}
                  className="mb-4 pb-4 border-b border-slate-700 flex-row items-center justify-between"
                >
                  <View className="flex-row items-center flex-1">
                    <View className="w-12 h-12 rounded-full bg-teal-600 items-center justify-center mr-3">
                      <Text className="text-white font-bold text-base">{initials}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-100 font-semibold text-base">
                        {displayName}
                      </Text>
                      <Text className="text-slate-400 text-sm">
                        {formatTimestamp(request.created_at)}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => handleDeny(request.id)}
                      className="border border-slate-600 px-3 py-2"
                    >
                      <Text className="text-slate-200 text-sm">Deny</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleAccept(request.id, request.user_id_1, request.user_id_2)}
                      className="bg-teal-600 border border-teal-600 px-3 py-2"
                    >
                      <Text className="text-white text-sm font-semibold">Accept</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          ) : (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base">
                No pending friend requests
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
