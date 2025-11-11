import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, Platform, TouchableOpacity, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '../components/Avatar';
import { SvgXml } from 'react-native-svg';
import FeedHeader from '../components/FeedHeader';
import CreatePostBox from '../components/CreatePostBox';
import ImageGallery from '../components/ImageGallery';
import PostReactions from '../components/PostReactions';
import PostContent from '../components/PostContent';
import { supabase, ensureConnection } from '../lib/supabase';
import { PostWithProfile, ReactionGroup } from '../types/database';
import { getPostReactions, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import { networkManager } from '../lib/networkManager';

const LOGO_SVG = `
<svg width="50" height="50" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <circle cx="100" cy="110" r="65" fill="#4A9FCC" opacity="0.3"/>
  <ellipse cx="100" cy="110" rx="60" ry="40" fill="#5DADE2"/>
  <ellipse cx="100" cy="110" rx="45" ry="30" fill="#85C1E9" opacity="0.5"/>
  <ellipse cx="100" cy="110" rx="30" ry="20" fill="#AED6F1" opacity="0.5"/>
  <line x1="40" y1="150" x2="40" y2="80" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="40" cy="70" rx="4" ry="12" fill="#6D4C41"/>
  <line x1="160" y1="150" x2="160" y2="85" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="160" cy="75" rx="4" ry="12" fill="#6D4C41"/>
  <ellipse cx="75" cy="105" rx="15" ry="12" fill="#43A047"/>
  <path d="M 75 105 L 80 105 L 80 110" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <ellipse cx="125" cy="115" rx="14" ry="11" fill="#43A047"/>
  <path d="M 125 115 L 130 115 L 130 120" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <circle cx="125" cy="112" r="3" fill="#FFE082"/>
  <circle cx="122" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="128" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="125" cy="108" r="2.5" fill="#FFF9C4"/>
  <path d="M 25 150 Q 20 120 18 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 28 150 Q 25 125 25 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 32 150 Q 30 130 28 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 175 150 Q 180 120 182 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 172 150 Q 175 125 175 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 168 150 Q 170 130 172 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 85 155 Q 87 145 88 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 90 155 Q 92 145 93 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 110 155 Q 108 145 107 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 115 155 Q 113 145 112 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
</svg>
`;

interface FeedScreenProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToUserProfile: (userId: string) => void;
  onNavigateToSearch: (query: string) => void;
}

type TimeRange = 'today' | 'yesterday' | 'week' | 'month' | 'all';

export default function FeedScreen({ onNavigateToProfile, onNavigateToSettings, onNavigateToUserProfile, onNavigateToSearch }: FeedScreenProps) {
  const { user, networkStatus } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRange>('week');
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});

  const fetchPosts = useCallback(async (forceRefresh: boolean = false, targetTimeRange?: TimeRange, retryCount: number = 0) => {
    try {
      // Check if we're online before attempting to fetch
      if (!networkManager.isOnline()) {
        console.log('Device is offline - skipping post fetch');
        setLoading(false);
        return;
      }

      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error('Not authenticated');
      }

      // Get user's profile settings
      const { data: settingsData, error: settingsError } = await supabase
        .from('profile_settings')
        .select('show_own_posts_in_feed')
        .eq('user_id', user.id)
        .single();

      if (settingsError) {
        console.error('Error fetching profile settings:', settingsError);
      }

      const showOwnPosts = settingsData?.show_own_posts_in_feed || false;

      // Get list of accepted friends
      const { data: friendshipsData, error: friendshipsError } = await supabase
        .from('friendships')
        .select('user_id_1, user_id_2')
        .eq('status', 'accepted')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

      if (friendshipsError) {
        throw friendshipsError;
      }

      // Extract friend IDs (the other user in each friendship)
      let userIdsToFetch = friendshipsData?.map(friendship =>
        friendship.user_id_1 === user.id ? friendship.user_id_2 : friendship.user_id_1
      ) || [];

      // Include own posts if setting is enabled OR if user has no friends (better onboarding)
      const hasFriends = userIdsToFetch.length > 0;
      if (showOwnPosts || !hasFriends) {
        userIdsToFetch = [...userIdsToFetch, user.id];
      }

      // Calculate time range boundaries
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfYesterday = new Date(startOfToday);
      startOfYesterday.setDate(startOfYesterday.getDate() - 1);
      const oneWeekAgo = new Date(now);
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const oneMonthAgo = new Date(now);
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

      // Fetch posts
      let postsData;
      if (userIdsToFetch.length > 0) {
        let query = supabase
          .from('posts')
          .select('*')
          .in('user_id', userIdsToFetch);

        // Apply time range filter
        const rangeToUse = targetTimeRange || timeRange;
        switch (rangeToUse) {
          case 'today':
            query = query.gte('created_at', startOfToday.toISOString());
            break;
          case 'yesterday':
            query = query.gte('created_at', startOfYesterday.toISOString());
            break;
          case 'week':
            query = query.gte('created_at', oneWeekAgo.toISOString());
            break;
          case 'month':
            query = query.gte('created_at', oneMonthAgo.toISOString());
            break;
          case 'all':
            // No filter for 'all'
            break;
        }

        const { data, error: postsError } = await query
          .order('created_at', { ascending: false })
          .limit(100);

        if (postsError) {
          throw postsError;
        }

        postsData = data;
      } else {
        // No friends and not showing own posts, show empty feed
        postsData = [];
      }

      // Fetch profiles for all unique user IDs
      const userIds = [...new Set(postsData?.map(post => post.user_id) || [])];

      let profilesData = [];
      if (userIds.length > 0) {
        const { data, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', userIds);

        if (profilesError) {
          throw profilesError;
        }

        profilesData = data || [];
      }

      // Map profiles to posts
      const newPostsWithProfiles = postsData?.map(post => ({
        ...post,
        profiles: profilesData?.find(profile => profile.id === post.user_id) || null,
      })) || [];

      // Merge with existing posts when loading more
      let finalPosts: PostWithProfile[];
      if (targetTimeRange && posts.length > 0) {
        // When loading more, merge with existing posts in state and deduplicate
        const postMap = new Map<string, PostWithProfile>();

        // Add existing posts
        posts.forEach(post => postMap.set(post.id, post));

        // Add new posts (will overwrite if duplicate)
        (newPostsWithProfiles as PostWithProfile[]).forEach(post => postMap.set(post.id, post));

        // Convert back to array and sort by creation date (newest first)
        finalPosts = Array.from(postMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      } else {
        finalPosts = newPostsWithProfiles as PostWithProfile[];
      }

      // Update state with merged posts
      setPosts(finalPosts);

      // Fetch reactions for all posts (using the authenticated user from this function)
      await fetchReactions(finalPosts.map(p => p.id), user.id);
    } catch (error: any) {
      console.error('Error fetching posts:', error);

      // Retry up to 2 times for auth errors (token refresh can take 2-5 seconds)
      if (error.message?.includes('Not authenticated') && retryCount < 2) {
        console.log(`Retrying fetchPosts after auth error (attempt ${retryCount + 1}/2)...`);
        await new Promise(resolve => setTimeout(resolve, 3000)); // Wait 3 seconds for token refresh
        return fetchPosts(forceRefresh, targetTimeRange, retryCount + 1);
      }
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  const fetchReactions = async (postIds: string[], userId: string) => {
    const reactionsMap: Record<string, ReactionGroup[]> = {};

    await Promise.all(
      postIds.map(async (postId) => {
        const reactions = await getPostReactions(postId, userId);
        reactionsMap[postId] = reactions;
      })
    );

    setPostReactions(reactionsMap);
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

  useEffect(() => {
    fetchPosts();
  }, [timeRange]); // Depend on timeRange directly instead of fetchPosts to avoid unnecessary rerenders

  // Add page visibility detection to refresh data when tab becomes visible
  useEffect(() => {
    if (Platform.OS === 'web') {
      const handleVisibilityChange = async () => {
        if (document.visibilityState === 'visible') {
          console.log('Tab visible - ensuring connection before refreshing');

          // Ensure Supabase client is connected and session is valid
          const connected = await ensureConnection();

          if (connected) {
            console.log('Connection verified - fetching posts');
            // Now safe to fetch data with refreshed token
            fetchPosts(true);
          } else {
            console.log('Connection check failed - skipping data fetch');
          }
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }, [fetchPosts]);

  // Posts are already filtered by time range at the database level
  const getFilteredPosts = () => {
    return posts;
  };

  const getNextTimeRange = (): TimeRange | null => {
    switch (timeRange) {
      case 'today':
        return 'yesterday';
      case 'yesterday':
        return 'week';
      case 'week':
        return 'month';
      case 'month':
        return 'all';
      case 'all':
      default:
        return null;
    }
  };

  const getLoadMoreButtonText = (): string => {
    switch (timeRange) {
      case 'today':
        return "See Yesterday's Posts";
      case 'yesterday':
        return "See Last Week's Posts";
      case 'week':
        return "See Last Month's Posts";
      case 'month':
        return "See All Posts";
      default:
        return "Load More Posts";
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    setTimeRange('week');
    await fetchPosts(true); // Force refresh from database
    setRefreshing(false);
  }, [fetchPosts]);

  const handlePostCreated = () => {
    // Refresh the feed after a new post is created
    setTimeRange('today');
    fetchPosts(true); // Force refresh to show new post
  };

  const handleLoadMore = async () => {
    const nextRange = getNextTimeRange();
    if (nextRange) {
      setTimeRange(nextRange);
      // Fetch posts for the new time range
      await fetchPosts(false, nextRange);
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

  const getDisplayName = (post: PostWithProfile): string => {
    return post.profiles?.display_name || 'Anonymous';
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      <FeedHeader
        onNavigateToProfile={onNavigateToProfile}
        onNavigateToSettings={onNavigateToSettings}
        onNavigateToUserProfile={onNavigateToUserProfile}
        onNavigateToSearch={onNavigateToSearch}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center' }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View className="w-full max-w-3xl px-4 py-6">
          <View className="flex-row items-center justify-center mb-8">
            <SvgXml xml={LOGO_SVG} width={50} height={50} />
            <Text className="text-3xl font-bold text-white ml-3">
              pond.
            </Text>
          </View>

          <CreatePostBox onPostCreated={handlePostCreated} />

          <View className="border-b border-slate-700 my-8" />

          {/* Show offline message if not connected */}
          {!networkStatus.isConnected || networkStatus.isInternetReachable === false ? (
            <View className="py-8 px-4 bg-slate-800 rounded-lg border border-slate-700">
              <Text className="text-slate-300 text-center text-base mb-2">
                You're offline
              </Text>
              <Text className="text-slate-500 text-center text-sm">
                Connect to the internet to see your feed
              </Text>
            </View>
          ) : loading ? (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base">
                Loading posts...
              </Text>
            </View>
          ) : posts.length > 0 ? (
            <>
              {getFilteredPosts().map((post) => (
                <View
                  key={post.id}
                  className="mb-8 pb-8 border-b border-slate-700"
                >
                  {/* Post header */}
                  <Pressable
                    className="flex-row items-center mb-3"
                    onPress={() => onNavigateToUserProfile(post.user_id)}
                  >
                    {({ pressed, hovered }) => (
                      <>
                        <Avatar
                          avatarUrl={post.profiles?.avatar_url}
                          displayName={getDisplayName(post)}
                          size="xs"
                          className="mr-2"
                          style={{
                            transform: [{ scale: pressed || hovered ? 1.1 : 1 }],
                          }}
                        />
                        <View>
                          <Text
                            className="font-semibold text-base"
                            style={{
                              color: pressed || hovered ? '#5eead4' : '#f1f5f9',
                              textDecorationLine: pressed || hovered ? 'underline' : 'none',
                              transform: [{ scale: pressed || hovered ? 1.05 : 1 }],
                            }}
                          >
                            {getDisplayName(post)}
                          </Text>
                          <Text className="text-slate-400 text-sm">
                            {formatTimestamp(post.created_at)}
                          </Text>
                        </View>
                      </>
                    )}
                  </Pressable>

                  {/* Post content */}
                  <View className="mb-3">
                    <PostContent content={post.content} />
                  </View>

                  {/* Post images */}
                  {post.image_url && <ImageGallery imageUrls={post.image_url} />}

                  {/* Post reactions */}
                  <PostReactions
                    postId={post.id}
                    reactions={postReactions[post.id] || []}
                    onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                    onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                  />
                </View>
              ))}

              {/* Load More Button */}
              {getNextTimeRange() && (
                <View className="py-6 items-center">
                  <TouchableOpacity
                    onPress={handleLoadMore}
                    className="border border-teal-600 px-6 py-3"
                  >
                    <Text className="text-teal-400 text-base font-semibold">
                      {getLoadMoreButtonText()}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          ) : null}

          {!loading && posts.length === 0 && (
            <View className="py-8">
              <Text className="text-slate-400 text-center text-base mb-4">
                No posts in your feed yet.
              </Text>
              <Text className="text-slate-500 text-center text-sm">
                Add friends to see their posts here. Use the search bar to find people!
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
