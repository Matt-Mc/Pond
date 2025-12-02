import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform } from 'react-native';
import Avatar from '../components/Avatar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import LoadingFrog from '../components/LoadingFrog';
import { supabase, ensureConnection } from '../lib/supabase';
import { Post, Profile, ReactionGroup } from '../types/database';
import ImageGallery from '../components/ImageGallery';
import PostCard from '../components/PostCard';
import { getPostReactions, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { getFriendsCount } from '../lib/friendships';
import { useToast } from '../lib/ToastContext';

interface UserProfileScreenProps {
  userId: string;
  onBack: () => void;
}

export default function UserProfileScreen({ userId, onBack }: UserProfileScreenProps) {
  const { user } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [friendshipStatus, setFriendshipStatus] = useState<'none' | 'pending_sent' | 'pending_received' | 'accepted'>('none');
  const [friendsCount, setFriendsCount] = useState(0);
  const [myFriendsCount, setMyFriendsCount] = useState(0);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const MAX_FRIENDS = 100;



  // Fetch posts only after friendship status is determined
  useEffect(() => {
    // Only fetch posts if viewing own profile or if friends
    if (user && (userId === user.id || friendshipStatus === 'accepted')) {
      fetchUserPosts();
    } else if (friendshipStatus !== 'none' && friendshipStatus !== 'pending_sent' && friendshipStatus !== 'pending_received') {
      // Still loading friendship status, don't clear posts yet
      return;
    } else {
      // Not friends and not own profile, clear posts
      setPosts([]);
      setLoading(false);
    }
  }, [friendshipStatus, userId]);

  const fetchMyFriendsCount = useCallback(async () => {
    if (!user?.id) return;

    try {
      const count = await getFriendsCount(user.id);
      setMyFriendsCount(count);
    } catch (error: any) {
      console.error('Error fetching my friends count:', error);
    }
  }, [user?.id]);

  const fetchUserProfile = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        throw error;
      }

      setProfile(data);
    } catch (error: any) {
      console.error('Error fetching user profile:', error);
      toast.showError('Failed to load profile: ' + error.message);
    }
  }, [userId, toast]);

  const fetchUserPosts = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setPosts(data || []);

      // Fetch reactions for all posts
      if (data && data.length > 0) {
        const reactionsMap: Record<string, ReactionGroup[]> = {};
        await Promise.all(
          data.map(async (post) => {
            const reactions = await getPostReactions(post.id, user.id);
            reactionsMap[post.id] = reactions;
          })
        );
        setPostReactions(reactionsMap);
      }
    } catch (error: any) {
      console.error('Error fetching user posts:', error);
      toast.showError('Failed to load posts: ' + error.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, userId, toast]);

  const checkFriendshipStatus = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Order user IDs so smaller ID is always first
      const [smallerId, largerId] = [user.id, userId].sort();

      const { data, error } = await supabase
        .from('friendships')
        .select('status, requester_id')
        .eq('user_id_1', smallerId)
        .eq('user_id_2', largerId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (!data) {
        setFriendshipStatus('none');
      } else if (data.status === 'accepted') {
        setFriendshipStatus('accepted');
      } else if (data.requester_id === user.id) {
        setFriendshipStatus('pending_sent');
      } else {
        setFriendshipStatus('pending_received');
      }
    } catch (error: any) {
      console.error('Error checking friendship status:', error);
    }
  }, [user?.id, userId]);

  const fetchFriendsCount = useCallback(async () => {
    try {
      const count = await getFriendsCount(userId);
      setFriendsCount(count);
    } catch (error: any) {
      console.error('Error fetching friends count:', error);
    }
  }, [userId]);

  useEffect(() => {
    const loadData = async () => {
      try {
        await Promise.all([
          fetchUserProfile(),
          checkFriendshipStatus(),
          fetchFriendsCount(),
          fetchMyFriendsCount(),
        ]);
      } catch (error: any) {
        console.error('Error loading user profile data:', error);
        // AuthContext handles authentication errors automatically
      }
    };

    if (userId && user?.id) {
      loadData();
    }
  }, [userId, user?.id]);

  // Add page visibility detection to refresh data when tab becomes visible
  useEffect(() => {
    if (Platform.OS === 'web' && userId && user?.id) {
      const handleVisibilityChange = async () => {
        if (document.visibilityState === 'visible') {
          console.log('Tab visible - ensuring connection before refreshing');

          // Ensure Supabase client is connected and session is valid
          const connected = await ensureConnection();

          if (connected) {
            console.log('Connection verified - fetching user profile data');
            // Now safe to fetch data with refreshed token
            await Promise.all([
              fetchUserProfile(),
              checkFriendshipStatus(),
              fetchFriendsCount(),
              fetchMyFriendsCount(),
            ]);
          } else {
            console.log('Connection check failed - skipping data fetch');
          }
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }, [userId, user?.id, fetchUserProfile, checkFriendshipStatus, fetchFriendsCount, fetchMyFriendsCount]);

  const handleFriendAction = async () => {
    if (!user) return;

    try {
      // Order user IDs so smaller ID is always first
      const [smallerId, largerId] = [user.id, userId].sort();

      if (friendshipStatus === 'none') {
        // Check if current user is at friend cap
        if (myFriendsCount >= MAX_FRIENDS) {
          toast.showWarning(`You've reached the friend limit of ${MAX_FRIENDS}. Remove some friends to add new ones.`);
          return;
        }

        // Check if target user is at friend cap
        if (friendsCount >= MAX_FRIENDS) {
          toast.showWarning(`${profile?.display_name || 'This user'} has reached their friend limit of ${MAX_FRIENDS}.`);
          return;
        }

        // Send friend request
        const { error } = await supabase
          .from('friendships')
          .insert({
            user_id_1: smallerId,
            user_id_2: largerId,
            status: 'pending',
            requester_id: user.id,
          });

        if (error) throw error;

        setFriendshipStatus('pending_sent');
      } else if (friendshipStatus === 'pending_sent') {
        // Cancel friend request
        const { error } = await supabase
          .from('friendships')
          .delete()
          .eq('user_id_1', smallerId)
          .eq('user_id_2', largerId);

        if (error) throw error;

        setFriendshipStatus('none');
      } else if (friendshipStatus === 'pending_received') {
        // Check if current user is at friend cap before accepting
        if (myFriendsCount >= MAX_FRIENDS) {
          toast.showWarning(`You've reached the friend limit of ${MAX_FRIENDS}. Remove some friends to add new ones.`);
          return;
        }

        // Accept friend request
        const { error } = await supabase
          .from('friendships')
          .update({ status: 'accepted', updated_at: new Date().toISOString() })
          .eq('user_id_1', smallerId)
          .eq('user_id_2', largerId);

        if (error) throw error;

        setFriendshipStatus('accepted');
        setFriendsCount(prev => prev + 1);
        setMyFriendsCount(prev => prev + 1);
      } else if (friendshipStatus === 'accepted') {
        // Unfriend
        const { error } = await supabase
          .from('friendships')
          .delete()
          .eq('user_id_1', smallerId)
          .eq('user_id_2', largerId);

        if (error) throw error;

        setFriendshipStatus('none');
        setFriendsCount(prev => prev - 1);
        setMyFriendsCount(prev => prev - 1);
      }
    } catch (error: any) {
      console.error('Error handling friend action:', error);
      toast.showError('Failed to update friendship: ' + error.message);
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

  const displayName = profile?.display_name || 'User';
  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Recently';

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Feed</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          {/* Profile Header */}
          <View className="items-center mb-8 bg-pond-surface p-6 rounded-3xl shadow-sm border border-pond-sand/50">
            <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="xl" className="mb-4" />
            <Text className="text-2xl font-serif font-bold text-pond-text mb-2">{displayName}</Text>
            {profile?.bio && (
              <Text className="text-pond-subtext text-base mb-2 text-center">{profile.bio}</Text>
            )}
            <Text className="text-pond-subtext text-sm mb-4">Joined {joinedDate}</Text>

            {/* Friend action button */}
            <TouchableOpacity
              onPress={handleFriendAction}
              className={`px-6 py-2 rounded-full ${friendshipStatus === 'accepted'
                ? 'border border-pond-sand bg-pond-surface'
                : friendshipStatus === 'pending_received'
                  ? 'bg-pond-accent border border-pond-accent'
                  : friendshipStatus === 'pending_sent'
                    ? 'border border-pond-sand bg-pond-surface'
                    : 'bg-pond-accent border border-pond-accent'
                }`}
            >
              <Text className={`text-sm font-semibold ${friendshipStatus === 'accepted' || friendshipStatus === 'pending_sent'
                ? 'text-pond-text'
                : 'text-white'
                }`}>
                {friendshipStatus === 'none' && 'Add Friend'}
                {friendshipStatus === 'pending_sent' && 'Request Sent'}
                {friendshipStatus === 'pending_received' && 'Accept Request'}
                {friendshipStatus === 'accepted' && 'Friends ✓'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          <View className="flex-row justify-center mb-8 pb-8 border-b border-pond-sand/30">
            {/* Only show post count if viewing own profile or if friends */}
            {user && (userId === user.id || friendshipStatus === 'accepted') && (
              <View className="items-center mx-8">
                <Text className="text-2xl font-serif font-bold text-pond-accent">{posts.length}</Text>
                <Text className="text-pond-subtext text-sm">Posts</Text>
              </View>
            )}
            <View className="items-center mx-8">
              <Text className="text-2xl font-serif font-bold text-pond-accent">{friendsCount}</Text>
              <Text className="text-pond-subtext text-sm">Friends</Text>
            </View>
          </View>

          {/* Posts */}
          <Text className="text-xl font-serif font-bold text-pond-text mb-6">Posts</Text>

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
                    id: profile?.id || userId,
                    display_name: displayName,
                    avatar_url: profile?.avatar_url || undefined,
                    created_at: profile?.created_at || '',
                    updated_at: profile?.updated_at || ''
                  }
                }}
                currentUserId={user?.id || ''}
                onNavigateToProfile={() => { }} // Already on profile
                reactions={postReactions[post.id] || []}
                onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
              />
            ))
          ) : (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                {user && userId !== user.id && friendshipStatus !== 'accepted'
                  ? 'Posts are only visible to friends'
                  : <LoadingFrog message="No posts yet." showQuote={true} />}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
