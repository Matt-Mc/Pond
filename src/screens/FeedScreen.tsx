import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, Platform, LayoutAnimation, UIManager, ActivityIndicator, Pressable } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import WelcomeCard from '../components/WelcomeCard';
import { catchupPosts, parseCheckpoint, reachedCheckpoint } from '../lib/catchup';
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
  const [checkpoint, setCheckpoint] = useState<string | null>(null);
  const [checkpointReady, setCheckpointReady] = useState(false);
  const [checkpointError, setCheckpointError] = useState(false);
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [allPosts, setAllPosts] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [postVersion, setPostVersion] = useState(0);
  const checkpointKey = `pond.catchup.v1:${user?.id}`;

  const loadCheckpoint = useCallback(async () => {
    setCheckpointError(false);
    try {
      setCheckpoint(parseCheckpoint(await AsyncStorage.getItem(checkpointKey)));
      setCheckpointReady(true);
    } catch { setCheckpointError(true); }
  }, [checkpointKey]);
  useEffect(() => { void loadCheckpoint(); }, [loadCheckpoint]);

  const markCaughtUp = async () => {
    // Use the newest fetched post, never the current clock: unseen arrivals stay new.
    const through = posts[0]?.created_at;
    if (!through || savingCheckpoint) return;
    setSavingCheckpoint(true);
    try {
      await AsyncStorage.setItem(checkpointKey, through);
      setCheckpoint(through); setAllPosts(false); setCheckpointError(false);
    } catch { setCheckpointError(true); }
    finally { setSavingCheckpoint(false); }
  };
  const newPosts = catchupPosts(posts, checkpoint);
  const visiblePosts = allPosts ? posts : newPosts;
  const endOfCatchup = reachedCheckpoint(posts, checkpoint, hasMore);
  const canLoadMore = hasMore && (allPosts || !endOfCatchup);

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
    setPostVersion(version => version + 1);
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
          <WelcomeCard postVersion={postVersion} onProfile={() => navigation.navigate('Settings')}
            onInvite={() => navigation.navigate('Invites')} onWrite={() => setFocusRequest(value => value + 1)} />
          <CreatePostBox onPostCreated={handlePostCreated} focusRequest={focusRequest} />

          <View style={{ marginBottom: 20, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <Text style={{ color: palette.text, fontFamily: 'Manrope_600SemiBold', fontSize: 23 }}>Around the pond</Text>
              <View style={{ flexDirection: 'row', backgroundColor: palette.surface, padding: 4, borderRadius: 24, borderWidth: 1, borderColor: palette.border }}>
                {['New for you', 'All posts'].map((label, index) => <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: allPosts === Boolean(index) }}
                  onPress={() => setAllPosts(Boolean(index))} style={{ minHeight: 40, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 20, backgroundColor: allPosts === Boolean(index) ? palette.surfaceMuted : 'transparent' }}>
                  <Text style={{ color: allPosts === Boolean(index) ? palette.accent : palette.subtext, fontSize: 12 }}>{label}</Text>
                </Pressable>)}
              </View>
            </View>
            <Text style={{ color: palette.subtext, fontSize: 12 }}>{allPosts ? 'Every moment, in order.' : checkpoint ? 'Shared since you last marked your pond caught up.' : 'A few moments from your friends. Mark caught up when you’re ready.'}</Text>
            {checkpointError && <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: palette.danger, fontSize: 12 }}>Your reading progress couldn’t be {checkpointReady ? 'saved' : 'opened'}.</Text>
              <Pressable accessibilityRole="button" onPress={checkpointReady ? markCaughtUp : loadCheckpoint} style={{ padding: 12 }}><Text style={{ color: palette.accent }}>Retry reading progress</Text></Pressable>
            </View>}
          </View>

          {/* Divider or Refresh Button */}
          {posts.length > 0 && showRefreshButton ? (
            <Animated.View
              entering={motionScale ? FadeIn.duration(800).delay(200) : undefined}
              exiting={motionScale ? FadeOut.duration(400) : undefined}
              style={{ marginBottom: 24, alignItems: 'center' }}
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
            null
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
          {loading || (!checkpointReady && !checkpointError) ? (
            <View className="py-8">
              <Text className="text-pond-subtext text-center text-base">
                Loading posts...
              </Text>
            </View>
          ) : posts.length > 0 ? (
            <>
              {visiblePosts.map((post) => (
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

              {(!allPosts && endOfCatchup || allPosts && !hasMore) && <View className="items-center py-10">
                <Text className="text-pond-accent text-xl mb-2">≈</Text>
                <Text className="text-pond-text font-heading font-semibold">{!allPosts && newPosts.length === 0 ? 'You’re all caught up.' : 'A little space for the rest of your day.'}</Text>
                <Text className="text-pond-subtext font-body text-sm mt-2">{!allPosts && newPosts.length === 0 ? 'Older moments are always here when you want them.' : 'That’s the end of these moments. Take your time.'}</Text>
                {newPosts.length > 0 && checkpointReady && <Button isDisabled={savingCheckpoint || Boolean(feedError)} onPress={markCaughtUp} variant="outline" className="mt-4 rounded-full"><ButtonText>{savingCheckpoint ? 'Saving your place…' : 'Mark caught up'}</ButtonText></Button>}
                {!allPosts && <Pressable accessibilityRole="button" onPress={() => setAllPosts(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginTop: 8 }}><Text style={{ color: palette.accent }}>Browse older moments</Text></Pressable>}
              </View>}
              {/* Load More Button */}
              {canLoadMore && (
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
