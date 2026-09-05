import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, Platform, LayoutAnimation, UIManager, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FeedHeader from '../components/FeedHeader';
import CreatePostBox from '../components/CreatePostBox';
import { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { getPostReactions, getPostReactionSummaries, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import PostCard from '../components/PostCard';
import { ScreenProps } from '../navigation/types';
import { Button, ButtonText } from '../../components/ui/button';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { getFeedPage } from '../lib/feed';
import { getPostCommentsBatch } from '../lib/comments';

const POSTS_PER_PAGE = 10;

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function FeedScreen({ navigation }: ScreenProps<'Feed'>) {
  const { user } = useAuth();
  const { palette, motionScale } = usePondTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [showRefreshButton, setShowRefreshButton] = useState(false);
  const [refreshingFeed, setRefreshingFeed] = useState(false);
  const [noNewPosts, setNoNewPosts] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const failedOffset = useRef(0);
  const pendingRefresh = useRef(false);
  const requestInFlight = useRef(false);
  const motionAllowed = useRef(motionScale > 0);
  motionAllowed.current = motionScale > 0;
  const postsRef = useRef<PostWithProfile[]>([]);

  const onNavigateToProfile = () => navigation.navigate('Profile');
  const onNavigateToSettings = () => navigation.navigate('Settings');
  const onNavigateToUserProfile = (userId: string) => navigation.navigate('UserProfile', { userId });
  const onNavigateToSearch = (query: string) => navigation.navigate('SearchResults', { query });
  const onNavigateToNotifications = () => navigation.navigate('Notifications');

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  const mergePosts = (existingPosts: PostWithProfile[], newPosts: PostWithProfile[]) => {
    const postMap = new Map<string, PostWithProfile>();

    existingPosts.forEach(post => postMap.set(post.id, post));
    newPosts.forEach(post => postMap.set(post.id, post));

    return Array.from(postMap.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  };

  const fetchPosts = useCallback(async (
    forceRefresh: boolean = false,
    currentOffset: number = 0,
    shouldAnimate: boolean = false
  ): Promise<PostWithProfile[] | null> => {
    if (!user) return null;
    if (requestInFlight.current) {
      if (forceRefresh) pendingRefresh.current = true;
      return null;
    }
    requestInFlight.current = true;
    setFeedError(null);

    try {
      const fetchedPosts = await getFeedPage(currentOffset, POSTS_PER_PAGE);
      const shouldMerge = currentOffset > 0 && postsRef.current.length > 0 && !forceRefresh;
      const finalPosts = shouldMerge
        ? mergePosts(postsRef.current, fetchedPosts)
        : fetchedPosts;
      const targetPostIds = shouldMerge
        ? fetchedPosts.map(post => post.id)
        : finalPosts.map(post => post.id);


      // Animate layout changes if requested
      if (shouldAnimate && motionAllowed.current) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }


      const [reactionsMap, commentsMap] = await Promise.all([
        getPostReactionSummaries(targetPostIds),
        getPostCommentsBatch(targetPostIds),
      ]);

      setHasMore(fetchedPosts.length === POSTS_PER_PAGE);
      setOffset(currentOffset);
      postsRef.current = finalPosts;
      setPosts(finalPosts);
      setPostReactions(prev => shouldMerge ? { ...prev, ...reactionsMap } : reactionsMap);
      setPostComments(prev => shouldMerge ? { ...prev, ...commentsMap } : commentsMap);

      return finalPosts;
    } catch (error: any) {
      console.error('Error fetching posts:', error);
      failedOffset.current = currentOffset;
      setFeedError(currentOffset > 0 ? 'Older posts could not be loaded. Your place is saved.' : 'The pond could not be refreshed. Please try again.');
      return null;
    } finally {
      requestInFlight.current = false;
      setLoading(false);
      if (pendingRefresh.current) {
        pendingRefresh.current = false;
        void fetchPosts(true, 0);
      }
    }
  }, [user]);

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
  }, [fetchPosts]);

  // Show refresh button after 1 minute
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowRefreshButton(true);
    }, 1 * 60 * 1000);

    return () => clearTimeout(timer);
  }, [posts]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    setShowRefreshButton(false);
    await fetchPosts(true, 0);
    setRefreshing(false);
  }, [fetchPosts]);

  const handleRefreshFeed = async () => {
    setRefreshingFeed(true);
    setNoNewPosts(false);
    const currentPostCount = posts.length;
    const currentTopPostId = posts[0]?.id;

    const refreshedPosts = await fetchPosts(true, 0);

    setRefreshingFeed(false);

    if (!refreshedPosts) return;
    const newPostCount = refreshedPosts.length;
    const newTopPostId = refreshedPosts[0]?.id;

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
    setShowRefreshButton(false);
    fetchPosts(true, 0, true);
  };

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore) return;

    setLoadingMore(true);
    const newOffset = offset + POSTS_PER_PAGE;
    await fetchPosts(false, newOffset);
    setLoadingMore(false);
  };

  const Container = PondScreen;

  return (
    <Container variant="content" className="flex-1 bg-pond-page">
      <FeedHeader
        onNavigateToProfile={onNavigateToProfile}
        onNavigateToSettings={onNavigateToSettings}
        onNavigateToUserProfile={onNavigateToUserProfile}
        onNavigateToSearch={onNavigateToSearch}
        onNavigateToNotifications={onNavigateToNotifications}
      />

      <PondScrollView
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
              entering={motionScale ? FadeIn.duration(800).delay(200) : undefined}
              exiting={motionScale ? FadeOut.duration(400) : undefined}
              style={{ marginTop: 40, marginBottom: 40, alignItems: 'center' }}
            >
              {refreshingFeed ? (
                <Animated.View
                  entering={motionScale ? FadeIn.duration(300) : undefined}
                  exiting={motionScale ? FadeOut.duration(200) : undefined}
                  className="flex-row items-center gap-2 px-4 py-2"
                >
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text className="text-pond-subtext text-sm font-medium">Checking...</Text>
                </Animated.View>
              ) : noNewPosts ? (
                <Animated.View
                  entering={motionScale ? FadeIn.duration(300) : undefined}
                  exiting={motionScale ? FadeOut.duration(200) : undefined}
                  className="px-6 py-2 bg-pond-surface-muted rounded-full border border-pond-border-light"
                >
                  <Text className="text-pond-subtext text-sm font-medium">No new posts yet!</Text>
                </Animated.View>
              ) : (
                <Animated.View
                  entering={motionScale ? FadeIn.duration(400) : undefined}
                  exiting={motionScale ? FadeOut.duration(200) : undefined}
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

          {feedError && (
            <View accessibilityRole="alert" className="bg-pond-surface border border-pond-border rounded-2xl p-5 mb-5">
              <Text className="text-pond-text font-body mb-3">{feedError}</Text>
              <Button isDisabled={refreshing || loadingMore || refreshingFeed} variant="outline"
                onPress={failedOffset.current > 0 ? handleLoadMore : onRefresh}>
                <ButtonText className="text-pond-accent">Try again</ButtonText>
              </Button>
            </View>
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
                    commentPreview={postComments[post.id]}
                    onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                    onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                    onNavigateToProfile={onNavigateToUserProfile}
                  />
                </View>
              ))}

              {!hasMore && <View className="items-center py-10">
                <Text className="text-pond-accent text-xl mb-2">≈</Text>
                <Text className="text-pond-text font-heading font-semibold">You’re all caught up.</Text>
                <Text className="text-pond-subtext font-body text-sm mt-2">A little space for the rest of your day.</Text>
              </View>}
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

          {!loading && !feedError && posts.length === 0 && (
            <View className="py-16 bg-pond-surface rounded-3xl border border-pond-border-light p-10 shadow-soft text-center">
              <Text className="text-pond-text text-center text-xl font-heading font-semibold mb-3">
                The pond is quiet.
              </Text>
              <Text className="text-pond-subtext text-center text-base leading-relaxed">
                Add friends to see their posts here.{'\n'}Use the search bar to find people!
              </Text>
              <Button className="mt-5 self-center" onPress={() => navigation.navigate('Invites')}><ButtonText>Invite a friend</ButtonText></Button>
            </View>
          )}
        </View>
      </PondScrollView>
    </Container>
  );
}
