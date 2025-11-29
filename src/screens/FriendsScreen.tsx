import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import Avatar from '../components/Avatar';

interface FriendsScreenProps {
  onBack: () => void;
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

export default function FriendsScreen({ onBack, onNavigateToUserProfile }: FriendsScreenProps) {
  const { user } = useAuth();
  const toast = useToast();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const MAX_FRIENDS = 100;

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
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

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

      // Remove from local state
      setFriends(prev => prev.filter(friend => friend.id !== friendshipId));

      toast.showSuccess(`${friendName} has been removed from your friends`);
    } catch (error: any) {
      console.error('Error removing friend:', error);
      toast.showError('Failed to remove friend: ' + error.message);
    }
  };

  const formatFriendsSince = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base font-medium">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <View className="mb-6">
            <Text className="text-2xl font-serif font-bold text-pond-text">
              Friends{' '}
              <Text className="text-pond-accent">
                {friends.length}
              </Text>
              <Text className="text-pond-subtext">/{MAX_FRIENDS}</Text>
            </Text>
            {friends.length < MAX_FRIENDS && (
              <Text className="text-pond-subtext text-sm mt-1">
                {MAX_FRIENDS - friends.length} slots remaining
              </Text>
            )}
            {friends.length >= MAX_FRIENDS && (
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
                  className="mb-4 p-4 bg-pond-surface border border-pond-accent/10 rounded-3xl shadow-md"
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
                              className="font-serif font-semibold text-base text-pond-text"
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
        </View>
      </ScrollView>
    </Container>
  );
}
