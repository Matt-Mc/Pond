import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, RefreshControl } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import ProfilePosts from '../components/ProfilePosts';
import PostingHistoryChart from '../components/PostingHistoryChart';
import LoadingFrog from '../components/LoadingFrog';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { Post, PostCommentPreview, ReactionGroup, ContributionDay } from '../types/database';
import { createReactionHandlers, getPostReactionSummaries } from '../lib/reactions';
import { checkFriendshipStatus, sendFriendRequest, cancelFriendRequest, acceptFriendRequest, removeFriend, FriendshipStatus, FROG_ID } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';
import { getProfilePosts } from '../lib/profilePosts';
import { getContributionData } from '../lib/postingHistory';
import { ScreenProps } from '../navigation/types';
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
  const [friend, setFriend] = useState<{ status: FriendshipStatus; direction: 'sent' | 'received' | null; id: string | null }>({ status: 'none', direction: null, id: null });
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [contributionData, setContributionData] = useState<ContributionDay[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);

  const reactions = createReactionHandlers(user, setPostReactions);
  const onBack = () => navigation.goBack();

  const loadUserProfile = useCallback(async () => {
    if (!userId || !user?.id) return;
    try {
      const [{ data: profileData, error: pe }, { count: fCount, error: fe }, fStatus, historyData] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('friendships').select('*', { count: 'exact', head: true }).eq('status', 'accepted').or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`),
        checkFriendshipStatus(user.id, userId),
        getContributionData(userId),
      ]);
      if (pe) throw pe;
      setProfile(profileData);
      if (!fe) setFriendsCount(fCount || 0);
      setFriend({ status: fStatus.status, direction: fStatus.direction, id: fStatus.friendshipId });
      setContributionData(historyData);

      if (fStatus.status === 'accepted' || user.id === userId) {
        const nextPosts = await getProfilePosts(userId);
        setPosts(nextPosts);
        const ids = nextPosts.map(p => p.id);
        const [rMap, cMap] = await Promise.all([getPostReactionSummaries(ids), getPostCommentsBatch(ids)]);
        setPostReactions(rMap);
        setPostComments(cMap);
      } else {
        setPosts([]); setPostReactions({}); setPostComments({});
      }
    } catch (e: any) {
      console.error('Error loading user profile:', e);
      toast.showError('Failed to load user profile: ' + e.message);
    } finally { setLoading(false); setRefreshing(false); }
  }, [userId, user?.id, toast]);

  useEffect(() => { void loadUserProfile(); }, [loadUserProfile]);

  const runFriendAction = async (
    optimistic: { status: FriendshipStatus; direction: 'sent' | 'received' | null },
    fn: () => Promise<boolean>,
    okMsg: string,
    errMsg: string,
    opts?: { reload?: boolean; info?: boolean; clearPosts?: boolean },
  ) => {
    const prev = friend;
    setFriend(f => ({ ...f, ...optimistic }));
    try {
      if (!(await fn())) throw new Error(errMsg);
      opts?.info ? toast.showInfo(okMsg) : toast.showSuccess(okMsg);
      if (opts?.reload) await loadUserProfile();
      else setFriend(f => ({ ...f, id: null }));
      if (opts?.clearPosts) setPosts([]);
    } catch (e) {
      console.error(errMsg, e);
      setFriend(prev);
      toast.showError(errMsg);
    }
  };

  const onPrimaryFriendPress = () => {
    if (!user?.id) return;
    if (friend.status === 'none') {
      void runFriendAction({ status: 'pending', direction: 'sent' }, () => sendFriendRequest(user.id, userId),
        userId === FROG_ID ? 'Frog accepted your request.' : 'Friend request sent!', 'Failed to send friend request', { reload: true });
    } else if (friend.status === 'pending' && friend.direction === 'sent' && friend.id) {
      void runFriendAction({ status: 'none', direction: null }, () => cancelFriendRequest(friend.id!), 'Friend request cancelled', 'Failed to cancel request');
    } else if (friend.status === 'pending' && friend.id) {
      void runFriendAction({ status: 'accepted', direction: friend.direction }, () => acceptFriendRequest(friend.id!), 'Friend request accepted!', 'Failed to accept request', { reload: true });
    } else if (friend.status === 'accepted' && friend.id) {
      void runFriendAction({ status: 'none', direction: null }, () => removeFriend(friend.id!), 'Friend removed', 'Failed to remove friend', { info: true, clearPosts: true });
    }
  };

  if (loading) {
    return <View className="flex-1 bg-pond-page items-center justify-center"><LoadingFrog message="Visiting pond..." /></View>;
  }
  if (!profile) {
    return (
      <PondScreen className="flex-1 bg-pond-page">
        <BackHeader label="Back" onBack={onBack} />
        <View className="flex-1 items-center justify-center p-8">
          <Text className="text-pond-text text-lg text-center mb-4">User not found</Text>
          <TouchableOpacity onPress={onBack} className="bg-pond-action px-6 py-3 rounded-full"><Text className="text-pond-on-accent font-bold">Go Back</Text></TouchableOpacity>
        </View>
      </PondScreen>
    );
  }

  const displayName = profile.display_name || 'User';
  const joinedDate = profile.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Recently';
  const isOwnProfile = user?.id === userId;
  const canSeePosts = isOwnProfile || friend.status === 'accepted';
  const friendLabel = friend.status === 'none' ? 'Add Friend'
    : friend.status === 'accepted' ? 'Friends ✓'
    : friend.direction === 'sent' ? 'Request Sent' : 'Accept Request';

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Back to Feed" onBack={onBack} />
      <PondScrollView className="flex-1" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadUserProfile(); }} tintColor={palette.accent} />}>
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <View className="items-center mb-8 bg-pond-surface p-6 rounded-3xl shadow-soft-xs border border-pond-sand/50">
            <Avatar avatarUrl={profile.avatar_url} displayName={displayName} size="xl" className="mb-4" />
            <Text className="text-2xl font-heading font-bold text-pond-text mb-2">{displayName}</Text>
            {profile.bio && <Text className="text-pond-subtext text-base mb-2 text-center">{profile.bio}</Text>}
            <Text className="text-pond-subtext text-sm mb-4">Joined {joinedDate}</Text>
            {!isOwnProfile && (
              <TouchableOpacity
                onPress={onPrimaryFriendPress}
                className={`px-6 py-2 rounded-full ${friend.status === 'accepted' ? 'border border-pond-sand bg-pond-surface' : 'bg-pond-action border border-pond-accent'}`}
              >
                <Text className={`text-sm font-semibold ${friend.status === 'accepted' || (friend.status === 'pending' && friend.direction === 'sent') ? 'text-pond-text' : 'text-white'}`}>{friendLabel}</Text>
              </TouchableOpacity>
            )}
            {!isOwnProfile && friend.status === 'pending' && friend.direction === 'received' && friend.id && (
              <TouchableOpacity
                onPress={() => void runFriendAction({ status: 'none', direction: null }, () => cancelFriendRequest(friend.id!), 'Friend request declined', 'Failed to decline request', { info: true })}
                className="mt-2"
              >
                <Text className="text-pond-danger text-sm">Decline Request</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row justify-center mb-8 pb-8 border-b border-pond-sand/30">
            {canSeePosts && (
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

          <ProfilePosts
            posts={canSeePosts ? posts.filter(p => p.user_id === userId) : []}
            activity={contributionData.length > 0 && (
              <View className="mb-8">
                <Text className="text-xl font-heading font-bold text-pond-text mb-4">Activity</Text>
                <PostingHistoryChart data={contributionData} />
              </View>
            )}
            renderPost={post => (
              <PostCard
                key={post.id}
                post={{ ...post, profiles: { id: profile.id, display_name: displayName, avatar_url: profile.avatar_url, created_at: profile.created_at, updated_at: profile.updated_at } }}
                currentUserId={user?.id || ''}
                onPinChange={isOwnProfile ? (id, pinned) => setPosts(cur => cur.map(i => i.id === id ? { ...i, is_pinned: pinned } : i)) : undefined}
                reactions={postReactions[post.id] || []}
                commentPreview={postComments[post.id]}
                onAddReaction={e => reactions.onAdd(post.id, e)}
                onRemoveReaction={e => reactions.onRemove(post.id, e)}
              />
            )}
            emptyState={
              <View className="py-8">
                <Text className="text-pond-subtext text-center text-base">{!canSeePosts ? 'Posts are only visible to friends' : 'No posts yet.'}</Text>
              </View>
            }
          />
        </View>
      </PondScrollView>
    </PondScreen>
  );
}
