import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Platform } from 'react-native';
import Avatar from '../components/Avatar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Post, PostCommentPreview, ReactionGroup, ContributionDay } from '../types/database';
import { getPostReactions, getPostReactionSummaries, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { checkFriendshipStatus, sendFriendRequest, cancelFriendRequest, acceptFriendRequest, removeFriend, FriendshipStatus } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';
import PostCard from '../components/PostCard';
import PostingHistoryChart from '../components/PostingHistoryChart';
import { getContributionData } from '../lib/postingHistory';
import { ScreenProps } from '../navigation/types';
import LoadingFrog from '../components/LoadingFrog';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { getPostCommentsBatch } from '../lib/comments';

export default function UserProfileScreen({ navigation, route }: ScreenProps<'UserProfile'>) {
  const { userId } = route.params;
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [friendshipStatus, setFriendshipStatus] = useState<FriendshipStatus>('none');
  const [requestDirection, setRequestDirection] = useState<'sent' | 'received' | null>(null);
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [contributionData, setContributionData] = useState<ContributionDay[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);

  const onBack = () => navigation.goBack();

  const loadUserProfile = useCallback(async () => {
    if (!userId || !user?.id) return;

    try {
      // Fetch profile data
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Fetch friends count
      const { count: fCount, error: fError } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'accepted')
        .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

      if (!fError) {
        setFriendsCount(fCount || 0);
      }

      // Check friendship status
      const { status, direction, friendshipId: fId } = await checkFriendshipStatus(user.id, userId);
      setFriendshipStatus(status);
      setRequestDirection(direction);
      setFriendshipId(fId);

      // Fetch user's posts ONLY if friends or own profile
      const isFriend = status === 'accepted';
      const isSelf = user.id === userId;

      if (isFriend || isSelf) {
        const { data: postsData, error: postsError } = await supabase
          .from('posts')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (postsError) throw postsError;
        const nextPosts = postsData || [];
        setPosts(nextPosts);

        const postIds = nextPosts.map(post => post.id);
        const [reactionsMap, commentsMap] = await Promise.all([
          getPostReactionSummaries(postIds),
          getPostCommentsBatch(postIds),
        ]);
        setPostReactions(reactionsMap);
        setPostComments(commentsMap);
      } else {
        setPosts([]);
        setPostReactions({});
        setPostComments({});
      }

      // Fetch contribution history
      const historyData = await getContributionData(userId);
      setContributionData(historyData);

    } catch (error: any) {
      console.error('Error loading user profile:', error);
      toast.showError('Failed to load user profile: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, user?.id, toast]);

  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadUserProfile();
  }, [loadUserProfile]);

  const handleSendRequest = async () => {
    if (!user?.id || !userId) return;

    try {
      // Optimistic update
      setFriendshipStatus('pending');
      setRequestDirection('sent');

      const success = await sendFriendRequest(user.id, userId);

      if (success) {
        toast.showSuccess('Friend request sent!');
        loadUserProfile(); // Reload to get ID
      } else {
        // Revert
        setFriendshipStatus('none');
        setRequestDirection(null);
        toast.showError('Failed to send friend request');
      }
    } catch (error) {
      console.error('Error sending friend request:', error);
      setFriendshipStatus('none');
      setRequestDirection(null);
      toast.showError('Failed to send friend request');
    }
  };

  const handleCancelRequest = async () => {
    if (!friendshipId && friendshipStatus === 'pending') {
      // If we don't have ID yet, try to reload first
      await loadUserProfile();
      if (!friendshipId) return;
    }

    if (!friendshipId) return;

    try {
      // Optimistic update
      setFriendshipStatus('none');
      setRequestDirection(null);

      const success = await cancelFriendRequest(friendshipId);

      if (success) {
        toast.showSuccess('Friend request cancelled');
        setFriendshipId(null);
      } else {
        // Revert
        setFriendshipStatus('pending');
        setRequestDirection('sent');
        toast.showError('Failed to cancel request');
      }
    } catch (error) {
      console.error('Error cancelling request:', error);
      setFriendshipStatus('pending');
      setRequestDirection('sent');
      toast.showError('Failed to cancel request');
    }
  };

  const handleAcceptRequest = async () => {
    if (!friendshipId) return;

    try {
      // Optimistic update
      setFriendshipStatus('accepted');

      const success = await acceptFriendRequest(friendshipId);

      if (success) {
        toast.showSuccess('Friend request accepted!');
      } else {
        // Revert
        setFriendshipStatus('pending');
        toast.showError('Failed to accept request');
      }
    } catch (error) {
      console.error('Error accepting request:', error);
      setFriendshipStatus('pending');
      toast.showError('Failed to accept request');
    }
  };

  const handleDeclineRequest = async () => {
    if (!friendshipId) return;

    // Rejecting is basically deleting the request
    try {
      // Optimistic update
      setFriendshipStatus('none');
      setRequestDirection(null);

      const success = await cancelFriendRequest(friendshipId);

      if (success) {
        toast.showInfo('Friend request declined');
        setFriendshipId(null);
      } else {
        // Revert
        setFriendshipStatus('pending');
        setRequestDirection('received');
        toast.showError('Failed to decline request');
      }
    } catch (error) {
      console.error('Error declining request:', error);
      setFriendshipStatus('pending');
      setRequestDirection('received');
      toast.showError('Failed to decline request');
    }
  };

  const handleRemoveFriend = async () => {
    if (!friendshipId) return;

    try {
      // Optimistic update
      setFriendshipStatus('none');

      const success = await removeFriend(friendshipId);

      if (success) {
        toast.showInfo('Friend removed');
        setFriendshipId(null);
        setPosts([]); // Clear posts since we are not friends anymore
      } else {
        // Revert
        setFriendshipStatus('accepted');
        toast.showError('Failed to remove friend');
      }
    } catch (error) {
      console.error('Error removing friend:', error);
      setFriendshipStatus('accepted');
      toast.showError('Failed to remove friend');
    }
  };

  const handleAddReaction = async (postId: string, emoji: string) => {
    if (!user) return;

    // Get user display name
    const userName = user.user_metadata?.display_name || 'You';

    // Optimistically update UI immediately
    setPostReactions(prev => ({
      ...prev,
      [postId]: optimisticallyAddReaction(
        prev[postId] || [],
        emoji,
        user.id,
        userName
      ),
    }));

    // Perform database update in background
    const success = await addReaction(postId, user.id, emoji);

    // If failed, revert by fetching actual state
    if (!success) {
      const reactions = await getPostReactions(postId, user.id);
      setPostReactions(prev => ({
        ...prev,
        [postId]: reactions,
      }));
    }
  };

  const handleRemoveReaction = async (postId: string, emoji: string) => {
    if (!user) return;

    // Optimistically update UI immediately
    setPostReactions(prev => ({
      ...prev,
      [postId]: optimisticallyRemoveReaction(
        prev[postId] || [],
        emoji,
        user.id
      ),
    }));

    // Perform database update in background
    const success = await removeReaction(postId, user.id, emoji);

    // If failed, revert by fetching actual state
    if (!success) {
      const reactions = await getPostReactions(postId, user.id);
      setPostReactions(prev => ({
        ...prev,
        [postId]: reactions,
      }));
    }
  };

  const Container = PondScreen;

  if (loading) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center">
        <LoadingFrog message="Visiting pond..." />
      </View>
    );
  }

  if (!profile && !loading) {
    return (
      <Container variant="content" className="flex-1 bg-pond-page">
        <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
          <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
            <Text className="text-pond-accent text-lg mr-2">←</Text>
            <Text className="text-pond-accent text-base">Back</Text>
          </TouchableOpacity>
        </View>
        <View className="flex-1 items-center justify-center p-8">
          <Text className="text-pond-text text-lg text-center mb-4">User not found</Text>
          <TouchableOpacity onPress={onBack} className="bg-pond-action px-6 py-3 rounded-full">
            <Text className="text-pond-on-accent font-bold">Go Back</Text>
          </TouchableOpacity>
        </View>
      </Container>
    );
  }

  const displayName = profile?.display_name || 'User';
  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Recently';

  const isOwnProfile = user?.id === userId;

  return (
    <Container variant="content" className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Feed</Text>
        </TouchableOpacity>
      </View>

      <PondScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
      >
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          {/* Profile Header */}
          <View className="items-center mb-8 bg-pond-surface p-6 rounded-3xl shadow-soft-xs border border-pond-sand/50">
            <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="xl" className="mb-4" />
            <Text className="text-2xl font-heading font-bold text-pond-text mb-2">{displayName}</Text>
            {profile?.bio && (
              <Text className="text-pond-subtext text-base mb-2 text-center">{profile.bio}</Text>
            )}
            <Text className="text-pond-subtext text-sm mb-4">Joined {joinedDate}</Text>

            {/* Friend action button - only show if not own profile */}
            {!isOwnProfile && (
              <TouchableOpacity
                onPress={() => {
                  if (friendshipStatus === 'none') handleSendRequest();
                  else if (friendshipStatus === 'pending') {
                    if (requestDirection === 'sent') handleCancelRequest();
                    else handleAcceptRequest();
                  }
                  else if (friendshipStatus === 'accepted') handleRemoveFriend();
                }}
                className={`px-6 py-2 rounded-full ${friendshipStatus === 'accepted'
                  ? 'border border-pond-sand bg-pond-surface'
                  : friendshipStatus === 'pending' && requestDirection === 'received'
                    ? 'bg-pond-action border border-pond-accent'
                    : 'bg-pond-action border border-pond-accent'
                  }`}
              >
                <Text className={`text-sm font-semibold ${friendshipStatus === 'accepted' || (friendshipStatus === 'pending' && requestDirection === 'sent')
                  ? 'text-pond-text'
                  : 'text-white'
                  }`}>
                  {friendshipStatus === 'none' && 'Add Friend'}
                  {friendshipStatus === 'pending' && requestDirection === 'sent' && 'Request Sent'}
                  {friendshipStatus === 'pending' && requestDirection === 'received' && 'Accept Request'}
                  {friendshipStatus === 'accepted' && 'Friends ✓'}
                </Text>
              </TouchableOpacity>
            )}

            {!isOwnProfile && friendshipStatus === 'pending' && requestDirection === 'received' && (
              <TouchableOpacity
                onPress={handleDeclineRequest}
                className="mt-2"
              >
                <Text className="text-pond-danger text-sm">Decline Request</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Stats */}
          <View className="flex-row justify-center mb-8 pb-8 border-b border-pond-sand/30">
            {/* Only show post count if viewing own profile or if friends */}
            {(isOwnProfile || friendshipStatus === 'accepted') && (
              <View className="items-center mx-8">
                <Text className="text-2xl font-heading font-bold text-pond-accent">{posts.length}</Text>
                <Text className="text-pond-subtext text-sm">Posts</Text>
              </View>
            )}
            <View className="items-center mx-8">
              <Text className="text-2xl font-heading font-bold text-pond-accent">{friendsCount}</Text>
              <Text className="text-pond-subtext text-sm">Friends</Text>
            </View>
          </View>

          {/* Contribution Chart */}
          {contributionData.length > 0 && (
            <View className="mb-8">
              <Text className="text-xl font-heading font-bold text-pond-text mb-4">Activity</Text>
              <PostingHistoryChart data={contributionData} />
            </View>
          )}

          {/* Posts */}
          <Text className="text-xl font-heading font-bold text-pond-text mb-6">Posts</Text>

          {loading ? (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                Loading posts...
              </Text>
            </View>
          ) : posts.length > 0 ? (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={{
                  ...post,
                  profiles: {
                    id: profile.id,
                    display_name: displayName,
                    avatar_url: profile.avatar_url,
                    created_at: profile.created_at,
                    updated_at: profile.updated_at
                  }
                }}
                currentUserId={user?.id || ''}
                onNavigateToProfile={() => { }} // Already on profile
                reactions={postReactions[post.id] || []}
                commentPreview={postComments[post.id]}
                onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
              />
            ))
          ) : (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                {!isOwnProfile && friendshipStatus !== 'accepted'
                  ? 'Posts are only visible to friends'
                  : 'No posts yet.'}
              </Text>
            </View>
          )}
        </View>
      </PondScrollView>
    </Container>
  );
}
