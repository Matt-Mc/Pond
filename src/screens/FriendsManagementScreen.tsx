import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';
import { getFriendsCount } from '../lib/friendships';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import Avatar from '../components/Avatar';

interface FriendsManagementScreenProps {
  onNavigateToUserProfile: (userId: string) => void;
}

interface Friend {
  id: string; // friendship id
  user_id: string; // the friend's user id
  user_id_1: string;
  user_id_2: string;
  accepted_at: string; // when the friendship was accepted
  profile?: Profile;
}

interface FriendRequest {
  id: string;
  requester_id: string;
  user_id_1: string;
  user_id_2: string;
  created_at: string;
  profile?: Profile;
}

type Tab = 'friends' | 'requests';

export default function FriendsManagementScreen({ onNavigateToUserProfile }: FriendsManagementScreenProps) {
  const { user } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<Tab>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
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

  const fetchFriends = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch accepted friendships where user is involved
      const { data: friendshipsData, error: friendshipsError } = await supabase
        .from('friendships')
        .select('*')
        .eq('status', 'accepted')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

      if (friendshipsError) {
        throw friendshipsError;
      }

      // Get friend IDs (the other user in each friendship)
      const friendIds = friendshipsData?.map(f => {
        return f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1;
      }) || [];

      // Fetch profiles for friends
      let profilesData = [];
      if (friendIds.length > 0) {
        const { data, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', friendIds);

        if (profilesError) {
          throw profilesError;
        }

        profilesData = data || [];
      }

      // Map profiles to friendships
      const friendsWithProfiles = friendshipsData?.map(friendship => {
        const friendUserId = friendship.user_id_1 === user.id ? friendship.user_id_2 : friendship.user_id_1;
        return {
          id: friendship.id,
          user_id: friendUserId,
          user_id_1: friendship.user_id_1,
          user_id_2: friendship.user_id_2,
          accepted_at: friendship.updated_at || friendship.created_at, // use updated_at as acceptance date
          profile: profilesData?.find(profile => profile.id === friendUserId),
        };
      }) || [];

      setFriends(friendsWithProfiles as Friend[]);
    } catch (error: any) {
      console.error('Error fetching friends:', error);
      toast.showError('Failed to load friends: ' + error.message);
    }
  }, [user, toast]);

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
    }
  }, [user, toast]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        await Promise.all([
          fetchFriends(),
          fetchPendingRequests(),
          fetchMyFriendsCount(),
        ]);
      } catch (error) {
        console.error('Error loading friends data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      loadData();
    }
  }, [user, fetchFriends, fetchPendingRequests, fetchMyFriendsCount]);

  const handleRemoveFriend = async (friendshipId: string, friendName: string) => {
    const confirmed = await showConfirm(
      'Remove Friend',
      `Are you sure you want to remove ${friendName} from your friends?`
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);

      if (error) throw error;

      // Remove from local state and update count
      setFriends(prev => prev.filter(friend => friend.id !== friendshipId));
      setMyFriendsCount(prev => prev - 1);

      toast.showSuccess(`${friendName} has been removed from your friends`);
    } catch (error: any) {
      console.error('Error removing friend:', error);
      toast.showError('Failed to remove friend: ' + error.message);
    }
  };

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

      // Remove from requests and update count
      setRequests(prev => prev.filter(req => req.id !== requestId));
      setMyFriendsCount(prev => prev + 1);

      // Reload friends to show the newly accepted friend
      await fetchFriends();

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
      toast.showSuccess('Friend request denied');
    } catch (error: any) {
      console.error('Error denying friend request:', error);
      toast.showError('Failed to deny friend request: ' + error.message);
    }
  };

  const formatFriendsSince = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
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

  return (
    <View className="flex-1 bg-pond-page">
      {/* Tab Navigation */}
      <View className="bg-pond-surface border-b border-pond-sand/30">
        <View className="flex-row">
          <TouchableOpacity
            onPress={() => setActiveTab('friends')}
            className={`flex-1 py-3 ${activeTab === 'friends' ? 'border-b-2 border-pond-accent' : ''}`}
          >
            <Text className={`text-center text-base font-heading font-semibold ${activeTab === 'friends' ? 'text-pond-accent' : 'text-pond-subtext'}`}>
              Friends {friends.length > 0 && `(${friends.length})`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('requests')}
            className={`flex-1 py-3 ${activeTab === 'requests' ? 'border-b-2 border-pond-accent' : ''}`}
          >
            <View className="flex-row items-center justify-center">
              <Text className={`text-center text-base font-heading font-semibold ${activeTab === 'requests' ? 'text-pond-accent' : 'text-pond-subtext'}`}>
                Requests
              </Text>
              {requests.length > 0 && (
                <View className="ml-2 bg-pond-accent rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center">
                  <Text className="text-white text-xs font-bold">{requests.length}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          {/* Friends Tab */}
          {activeTab === 'friends' && (
            <>
              <View className="mb-6">
                <Text className="text-2xl font-heading font-bold text-pond-text">
                  Friends{' '}
                  <Text className="text-pond-accent">
                    {myFriendsCount}
                  </Text>
                  <Text className="text-pond-subtext">/{MAX_FRIENDS}</Text>
                </Text>
                {myFriendsCount < MAX_FRIENDS && (
                  <Text className="text-pond-subtext text-sm mt-1">
                    {MAX_FRIENDS - myFriendsCount} slots remaining
                  </Text>
                )}
                {myFriendsCount >= MAX_FRIENDS && (
                  <Text className="text-orange-400 text-sm mt-1">
                    Friend limit reached
                  </Text>
                )}
              </View>

              {loading ? (
                <View className="py-8">
                  <Text className="text-pond-subtext text-center text-base">
                    Loading friends...
                  </Text>
                </View>
              ) : friends.length > 0 ? (
                friends.map((friend) => {
                  const displayName = friend.profile?.display_name || 'User';
                  const avatarUrl = friend.profile?.avatar_url;

                  return (
                    <View
                      key={friend.id}
                      className="mb-4 p-4 bg-pond-surface border border-pond-accent/10 rounded-3xl shadow-soft"
                    >
                      <View className="flex-row items-center justify-between">
                        <Pressable
                          onPress={() => onNavigateToUserProfile(friend.user_id)}
                          className="flex-row items-center flex-1"
                        >
                          {({ pressed, hovered }: any) => (
                            <>
                              <Avatar
                                avatarUrl={avatarUrl}
                                displayName={displayName}
                                size="md"
                                className="mr-3"
                                style={{ transform: [{ scale: pressed || hovered ? 1.1 : 1 }] }}
                              />
                              <View className="flex-1">
                                <Text
                                  className="font-heading font-semibold text-base text-pond-text"
                                  style={{
                                    textDecorationLine: pressed || hovered ? 'underline' : 'none',
                                  }}
                                >
                                  {displayName}
                                </Text>
                                <Text className="text-pond-subtext text-sm">
                                  Friends since {formatFriendsSince(friend.accepted_at)}
                                </Text>
                              </View>
                            </>
                          )}
                        </Pressable>

                        <TouchableOpacity
                          onPress={() => handleRemoveFriend(friend.id, displayName)}
                          className="border border-pond-sand px-3 py-2 rounded-full"
                        >
                          <Text className="text-pond-subtext text-sm">Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              ) : (
                <View className="py-8">
                  <Text className="text-pond-subtext text-center text-base">
                    No friends yet
                  </Text>
                </View>
              )}
            </>
          )}

          {/* Requests Tab */}
          {activeTab === 'requests' && (
            <>
              <Text className="text-2xl font-heading font-bold text-pond-text mb-6">Friend Requests</Text>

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
                      className="mb-4 p-4 bg-pond-surface border border-pond-accent/10 rounded-3xl shadow-soft flex-row items-center justify-between"
                    >
                      <View className="flex-row items-center flex-1">
                        <Avatar avatarUrl={request.profile?.avatar_url} displayName={displayName} size="md" className="mr-3" />
                        <View className="flex-1">
                          <Text className="text-pond-text font-heading font-semibold text-base">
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
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
