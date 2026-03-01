import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, Platform, LayoutAnimation, UIManager, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FeedHeader from '../components/FeedHeader';
import CreatePostBox from '../components/CreatePostBox';
import { supabase } from '../lib/supabase';
import { PostWithProfile, ReactionGroup } from '../types/database';
import { getPostReactions, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import PostCard from '../components/PostCard';
import { ScreenProps } from '../navigation/types';
import { Button, ButtonText } from '../../components/ui/button';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const POSTS_PER_PAGE = 10;

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function FeedScreen({ navigation }: ScreenProps<'Feed'>) {
  const { user } = useAuth();
  const { palette } = usePondTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [showRefreshButton, setShowRefreshButton] = useState(false);
  const [refreshingFeed, setRefreshingFeed] = useState(false);
  const [noNewPosts, setNoNewPosts] = useState(false);

  const onNavigateToProfile = () => navigation.navigate('Profile');
  const onNavigateToSettings = () => navigation.navigate('Settings');
  const onNavigateToUserProfile = (userId: string) => navigation.navigate('UserProfile', { userId });
  const onNavigateToSearch = (query: string) => navigation.navigate('SearchResults', { query });
  const onNavigateToNotifications = () => navigation.navigate('Notifications');

  const fetchPosts = useCallback(async (forceRefresh: boolean = false, currentOffset: number = 0, shouldAnimate: boolean = false) => {
    if (!user) return;

    try {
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

      // Fetch posts with pagination
      let postsData;
      if (userIdsToFetch.length > 0) {
        const { data, error: postsError } = await supabase
          .from('posts')
          .select('*')
          .in('user_id', userIdsToFetch)
          .order('created_at', { ascending: false })
          .range(currentOffset, currentOffset + POSTS_PER_PAGE - 1);

        if (postsError) {
          throw postsError;
        }

        postsData = data;

        // Check if there are more posts to load
        setHasMore(data.length === POSTS_PER_PAGE);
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
      if (currentOffset > 0 && posts.length > 0 && !forceRefresh) {
        // When loading more, append new posts to existing ones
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

      // Animate layout changes if requested
      if (shouldAnimate) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }

      // Update state with merged posts
      setPosts(finalPosts);

      // Fetch reactions for all posts
      await fetchReactions(finalPosts.map(p => p.id), user.id);
    } catch (error: any) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  }, [posts, user]);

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

    const userName = user.user_metadata?.display_name || 'You';

    setPostReactions(prev => ({
      ...prev,
      [postId]: optimisticallyAddReaction(
        prev[postId] || [],
        emoji,
        user.id,
        userName
      ),
    }));

    const success = await addReaction(postId, user.id, emoji);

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

    setPostReactions(prev => ({
      ...prev,
      [postId]: optimisticallyRemoveReaction(
        prev[postId] || [],
        emoji,
        user.id
      ),
    }));

    const success = await removeReaction(postId, user.id, emoji);

    if (!success) {
      const reactions = await getPostReactions(postId, user.id);
      setPostReactions(prev => ({
        ...prev,
        [postId]: reactions,
      }));
    }
  };

  useEffect(() => {
    fetchPosts(false, 0);
  }, []);

  // Show refresh button after 1 minute
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowRefreshButton(true);
    }, 1 * 60 * 1000);

    return () => clearTimeout(timer);
  }, [posts]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    setOffset(0);
    setHasMore(true);
    setShowRefreshButton(false);
    await fetchPosts(true, 0);
    setRefreshing(false);
  }, [fetchPosts]);

  const handleRefreshFeed = async () => {
    setRefreshingFeed(true);
    setNoNewPosts(false);
    const currentPostCount = posts.length;
    const currentTopPostId = posts[0]?.id;

    setOffset(0);
    setHasMore(true);
    await fetchPosts(true, 0);

    setRefreshingFeed(false);

    const newPostCount = posts.length;
    const newTopPostId = posts[0]?.id;

    if (newPostCount === currentPostCount && newTopPostId === currentTopPostId) {
      setNoNewPosts(true);
      setTimeout(() => {
        setNoNewPosts(false);
        setShowRefreshButton(false);
      }, 3000);
    } else {
      setShowRefreshButton(false);
    }
  };

  const handlePostCreated = (postId?: string) => {
    if (postId) {
      // Could track this if needed
    }
    setOffset(0);
    setHasMore(true);
    setShowRefreshButton(false);
    fetchPosts(true, 0, true);
  };

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore) return;

    setLoadingMore(true);
    const newOffset = offset + POSTS_PER_PAGE;
    setOffset(newOffset);
    await fetchPosts(false, newOffset);
    setLoadingMore(false);
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      <FeedHeader
        onNavigateToProfile={onNavigateToProfile}
        onNavigateToSettings={onNavigateToSettings}
        onNavigateToUserProfile={onNavigateToUserProfile}
        onNavigateToSearch={onNavigateToSearch}
        onNavigateToNotifications={onNavigateToNotifications}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center' }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
      >
        <View className="w-full max-w-3xl px-4 py-6">
          <CreatePostBox onPostCreated={handlePostCreated} />

          {/* Divider or Refresh Button */}
          {posts.length > 0 && showRefreshButton ? (
            <Animated.View
              entering={FadeIn.duration(800).delay(200)}
              exiting={FadeOut.duration(400)}
              style={{ marginTop: 40, marginBottom: 40, alignItems: 'center' }}
            >
              {refreshingFeed ? (
                <Animated.View
                  entering={FadeIn.duration(300)}
                  exiting={FadeOut.duration(200)}
                  className="flex-row items-center gap-2 px-4 py-2"
                >
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text className="text-pond-subtext text-sm font-medium">Checking...</Text>
                </Animated.View>
              ) : noNewPosts ? (
                <Animated.View
                  entering={FadeIn.duration(300)}
                  exiting={FadeOut.duration(200)}
                  className="px-6 py-2 bg-pond-surface-muted rounded-full border border-pond-border-light"
                >
                  <Text className="text-pond-subtext text-sm font-medium">No new posts yet!</Text>
                </Animated.View>
              ) : (
                <Animated.View
                  entering={FadeIn.duration(400)}
                  exiting={FadeOut.duration(200)}
                  style={{ alignSelf: 'center' }}
                >
                  <Button
                    onPress={handleRefreshFeed}
                    size="sm"
                    className="bg-primary-500 hover:bg-primary-600 rounded-full shadow-soft"
                    style={{ paddingHorizontal: 24, minWidth: 'auto' }}
                  >
                    <ButtonText className="text-sm font-medium">
                      Check for New Posts
                    </ButtonText>
                  </Button>
                </Animated.View>
              )}
            </Animated.View>
          ) : (
            <View className="border-b border-pond-sand-subtle my-10" />
          )}

          {loading ? (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                Loading posts...
              </Text>
            </View>
          ) : posts.length > 0 ? (
            <>
              {posts.map((post) => (
                <View key={post.id}>
                  <PostCard
                    post={post}
                    currentUserId={user?.id}
                    reactions={postReactions[post.id] || []}
                    onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                    onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                    onNavigateToProfile={onNavigateToUserProfile}
                  />
                </View>
              ))}

              {/* Load More Button */}
              {hasMore && (
                <View className="py-6 items-center">
                  {loadingMore ? (
                    <ActivityIndicator size="large" color={palette.accent} />
                  ) : (
                    <Button
                      onPress={handleLoadMore}
                      size="sm"
                      className="bg-primary-500 hover:bg-primary-600 rounded-full shadow-soft"
                    >
                      <ButtonText className="text-sm font-medium">
                        Load More
                      </ButtonText>
                    </Button>
                  )}
                </View>
              )}
            </>
          ) : null}

          {!loading && posts.length === 0 && (
            <View className="py-16 bg-pond-surface rounded-3xl border border-pond-border-light p-10 shadow-soft text-center">
              <Text className="text-pond-text text-center text-xl font-heading font-semibold mb-3">
                The pond is quiet.
              </Text>
              <Text className="text-pond-subtext text-center text-base leading-relaxed">
                Add friends to see their posts here.{'\n'}Use the search bar to find people!
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Container>
  );
}
