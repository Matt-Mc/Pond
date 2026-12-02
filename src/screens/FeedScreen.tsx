import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, RefreshControl, Platform, LayoutAnimation, UIManager, ActivityIndicator, Pressable } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import WelcomeCard from '../components/WelcomeCard';
import { catchupPosts, comparePostTimes, reachedCheckpoint } from '../lib/catchup';
import { useCatchup } from '../lib/useCatchup';
import { useCatchupPreview } from '../lib/useCatchupPreview';
import { CatchupPreviewControls, CatchupPreviewEntry } from '../components/CatchupPreviewControls';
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
const CATCHUP_PREVIEW_HREF = '/?catchup=preview';
const dayHeading = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
});

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function FeedScreen(props: ScreenProps<'Feed'>) {
  const { user } = useAuth();
  return user ? <AccountFeed key={user.id} {...props} accountId={user.id} /> : null;
}

function AccountFeed({ navigation, accountId }: ScreenProps<'Feed'> & { accountId: string }) {
  const { user } = useAuth();
  const { palette, motionScale } = usePondTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextOffset = useRef<number | null>(null);
  const scroll = useRef({ height: 0, content: 0, y: 0 });
  const focused = useIsFocused();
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
  const { checkpoint, ready: checkpointReady, failed: checkpointError, saving: savingCheckpoint, sync, markPreview } = useCatchup(accountId);
  const [allPosts, setAllPosts] = useState(false);
  const [ordinaryFeedEnabled, setOrdinaryFeedEnabled] = useState(() =>
    Platform.OS !== 'web' || typeof window === 'undefined' ||
    new URLSearchParams(window.location.search).get('catchup') !== 'preview'
  );
  const preview = useCatchupPreview(accountId, checkpoint, markPreview);
  const inPreview = preview.open && !allPosts;
  const showOrdinaryFeed = ordinaryFeedEnabled && !inPreview;
  const canMarkPreview = Boolean(preview.reading?.through && !preview.reading.next);
  const setVisibleReactions = inPreview ? preview.setReactions : setPostReactions;
  const visibleReactions = inPreview ? preview.reactions : postReactions;
  const visibleComments = inPreview ? preview.comments : postComments;
  const [tourOpen, setTourOpen] = useState(false);
  const [postVersion, setPostVersion] = useState(0);

  const markCaughtUp = async () => {
    // Use the newest fetched post, never the current clock: unseen arrivals stay new.
    const through = posts[0]?.created_at;
    if (!through || savingCheckpoint) return;
    if (await sync(through)) setAllPosts(false);
  };
  const newPosts = useMemo(() => catchupPosts(posts, checkpoint), [posts, checkpoint]);
  const visiblePosts = inPreview ? preview.reading?.posts : allPosts ? posts : newPosts;
  const days = useMemo(() => {
    const groups: { date: string; posts: PostWithProfile[] }[] = [];
    for (const post of visiblePosts || []) {
      const date = dayHeading.format(new Date(post.created_at));
      const last = groups[groups.length - 1];
      if (last?.date === date) last.posts.push(post);
      else groups.push({ date, posts: [post] });
    }
    return groups;
  }, [visiblePosts]);
  const endOfCatchup = reachedCheckpoint(posts, checkpoint, hasMore);
  const canLoadMore = showOrdinaryFeed && hasMore && (allPosts || !endOfCatchup);

  function backToFeed() {
    preview.close();
    setOrdinaryFeedEnabled(true);
  }

  const onNavigateToSettings = () => navigation.navigate('Settings');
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
      (a, b) => comparePostTimes(b.created_at, a.created_at)
    );
  };

  const fetchPosts = useCallback(async (
    forceRefresh: boolean = false,
    currentOffset: number = 0,
    shouldAnimate: boolean = false
  ): Promise<PostWithProfile[] | null> => {
    if (!user || !ordinaryFeedEnabled) return null;
    if (requestInFlight.current) {
      if (forceRefresh) pendingRefresh.current = true;
      return null;
    }
    requestInFlight.current = true;
    nextOffset.current = null;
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
      nextOffset.current = fetchedPosts.length === POSTS_PER_PAGE ? currentOffset + fetchedPosts.length : null;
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
  }, [user, ordinaryFeedEnabled]);

  const handleAddReaction = async (postId: string, emoji: string) => {
    if (!user) return;

    const userName = user.user_metadata?.display_name || 'You';

    setVisibleReactions(prev => ({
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
      setVisibleReactions(prev => ({
        ...prev,
        [postId]: reactions,
      }));
    }
  };

  const handleRemoveReaction = async (postId: string, emoji: string) => {
    if (!user) return;

    setVisibleReactions(prev => ({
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
      setVisibleReactions(prev => ({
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
    await Promise.all([fetchPosts(true, 0), sync()]);
    setRefreshing(false);
  }, [fetchPosts, sync]);

  const handleRefreshFeed = async () => {
    setRefreshingFeed(true);
    setNoNewPosts(false);
    const currentPostCount = posts.length;
    const currentTopPostId = posts[0]?.id;

    const [refreshedPosts] = await Promise.all([fetchPosts(true, 0), sync()]);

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

  const loadOlderPosts = async (pageOffset: number) => {
    if (requestInFlight.current) return;
    setLoadingMore(true);
    await fetchPosts(false, pageOffset);
    setLoadingMore(false);
  };

  const loadNearEnd = () => {
    const { height, content, y } = scroll.current;
    if (!focused || loading || (!checkpointReady && !checkpointError) || !canLoadMore || feedError ||
        height <= 0 || content <= 0 || nextOffset.current === null) return;
    if (content - height - y <= height * 0.6) void loadOlderPosts(nextOffset.current);
  };

  const Container = PondScreen;

  useEffect(() => navigation.addListener('focus', () => {
    if (tourOpen) {
      setTourOpen(false);
      void fetchPosts(true);
    }
  }), [navigation, tourOpen, fetchPosts]);

  return (
    <Container variant="content" className="flex-1 bg-pond-page">
      <FeedHeader
        onNavigateToSettings={onNavigateToSettings}
        onNavigateToSearch={onNavigateToSearch}
        onNavigateToNotifications={onNavigateToNotifications}
      />

      <PondScrollView
        testID="feed-timeline"
        className="flex-1"
        onLayout={({ nativeEvent }) => {
          scroll.current.height = nativeEvent.layout.height;
          loadNearEnd();
        }}
        onContentSizeChange={(_, height) => {
          scroll.current.content = height;
          loadNearEnd();
        }}
        onScroll={({ nativeEvent }) => {
          scroll.current = {
            y: nativeEvent.contentOffset.y,
            content: nativeEvent.contentSize.height,
            height: nativeEvent.layoutMeasurement.height,
          };
          loadNearEnd();
        }}
        contentContainerStyle={{ alignItems: 'center' }}
        refreshControl={
          showOrdinaryFeed ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} /> : undefined
        }
      >
        <View className="w-full max-w-3xl px-4 py-6">
          <WelcomeCard postVersion={postVersion} onOpen={progress => {
            setTourOpen(true);
            navigation.navigate('WelcomeTour', progress);
          }} />
          {!tourOpen && <CreatePostBox onPostCreated={handlePostCreated} />}

          <View className="bg-pond-surface rounded-2xl p-4" style={{ marginBottom: 20, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <Text style={{ color: palette.text, fontFamily: 'Manrope_600SemiBold', fontSize: 23 }}>Around the pond</Text>
              <View style={{ flexDirection: 'row', backgroundColor: palette.surface, padding: 4, borderRadius: 24, borderWidth: 1, borderColor: palette.border }}>
                {['New for you', 'All posts'].map((label, index) => <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: allPosts === Boolean(index) }}
                  onPress={() => {
                    if (index) backToFeed();
                    setAllPosts(Boolean(index));
                  }} style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 20,
                    backgroundColor: allPosts === Boolean(index) || pressed ? palette.accentLight : 'transparent' })}>
                  <Text style={{ color: allPosts === Boolean(index) ? palette.accent : palette.subtext, fontSize: 12,
                    textDecorationLine: allPosts === Boolean(index) ? 'underline' : 'none' }}>{label}</Text>
                </Pressable>)}
              </View>
            </View>
            <Text style={{ color: palette.subtext, fontSize: 12 }}>
              {inPreview || !ordinaryFeedEnabled ? 'Catch-up preview. Read ten moments at a time.'
                : allPosts ? 'Every moment, in order.'
                : checkpoint ? 'Shared since you last marked your pond caught up.'
                : 'A few moments from your friends. Mark caught up when you’re ready.'}
            </Text>
            {!allPosts && !inPreview && (
              Platform.OS === 'web' && ordinaryFeedEnabled ? (
                <Pressable accessibilityRole="link" {...{ href: CATCHUP_PREVIEW_HREF }}
                  style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ color: palette.accent, textDecorationLine: 'underline' }}>Catch-up preview</Text>
                </Pressable>
              ) : preview.storageReady && (
                <View className="items-start gap-2">
                  <CatchupPreviewEntry canResume={preview.canResume}
                    disabled={!checkpointReady || checkpointError || preview.loading || savingCheckpoint}
                    onResume={preview.resumeReading} onStart={preview.start} />
                  {!ordinaryFeedEnabled && (
                    <Button variant="outline" onPress={backToFeed}><ButtonText>Back to feed</ButtonText></Button>
                  )}
                </View>
              )
            )}
            {inPreview && preview.reading?.anchorLost && (
              <Text accessibilityRole="alert" style={{ color: palette.subtext }}>
                {preview.reading.posts.length
                  ? 'Your saved moment is unavailable. Here’s the next older moment.'
                  : 'Your saved moment is unavailable. There are no older new moments.'}
              </Text>
            )}
            {checkpointError && <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: palette.danger, fontSize: 12 }}>Your reading progress couldn’t sync.</Text>
              <Pressable accessibilityRole="button" onPress={() => void sync()} style={{ padding: 12 }}><Text style={{ color: palette.accent }}>Retry reading progress</Text></Pressable>
            </View>}
          </View>

          {/* Divider or Refresh Button */}
          {showOrdinaryFeed && posts.length > 0 && showRefreshButton ? (
            <Animated.View
              entering={motionScale ? FadeIn.duration(800).delay(200) : undefined}
              exiting={motionScale ? FadeOut.duration(400) : undefined}
              style={{ marginBottom: 24, alignItems: 'center' }}
            >
              {refreshingFeed ? (
                <Animated.View
                  entering={motionScale ? FadeIn.duration(300) : undefined}
                  exiting={motionScale ? FadeOut.duration(200) : undefined}
                  className="flex-row items-center gap-2 px-4 py-2 bg-pond-surface rounded-full"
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
                    className="rounded-full shadow-soft"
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

          {showOrdinaryFeed && feedError && failedOffset.current === 0 && (
            <View accessibilityRole="alert" className="bg-pond-surface border border-pond-border rounded-2xl p-5 mb-5">
              <Text className="text-pond-text font-body mb-3">{feedError}</Text>
              <Button isDisabled={refreshing || loadingMore || refreshingFeed} variant="outline"
                onPress={onRefresh}>
                <ButtonText className="text-pond-accent">Try again</ButtonText>
              </Button>
            </View>
          )}
          {showOrdinaryFeed && (loading || (!checkpointReady && !checkpointError)) ? (
            <View className="py-8 bg-pond-surface rounded-2xl">
              <Text className="text-pond-subtext text-center text-base">
                Loading posts...
              </Text>
            </View>
          ) : inPreview || (showOrdinaryFeed && posts.length > 0) ? (
            <>
              {days.map(day => (
                <View key={day.date}>
                  <View className="flex-row items-center gap-3 mt-2 mb-4">
                    <Text accessibilityRole="header" className="shrink text-base font-heading font-semibold text-pond-text-soft bg-pond-surface rounded-full px-3 py-1">{day.date}</Text>
                    <View className="flex-1 h-px bg-pond-border" />
                  </View>
                  {day.posts.map(post => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUserId={user?.id}
                      reactions={visibleReactions[post.id] || []}
                      commentPreview={visibleComments[post.id]}
                      onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                      onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                    />
                  ))}
                </View>
              ))}

              {inPreview && preview.paused && (
                <View className="items-center gap-3 py-8 bg-pond-surface rounded-2xl">
                  <Text accessibilityLiveRegion="polite" className="text-center text-pond-text-soft">
                    {preview.storageError ? 'Your place couldn’t be saved on this device.' : 'Your place is saved.'}
                  </Text>
                  <CatchupPreviewEntry canResume={preview.canResume}
                    disabled={!checkpointReady || checkpointError || savingCheckpoint}
                    onResume={preview.resumeReading} onStart={preview.start} />
                  <Button variant="outline" onPress={backToFeed}><ButtonText>Back to feed</ButtonText></Button>
                </View>
              )}
              {inPreview && !preview.paused && (
                <CatchupPreviewControls loading={preview.loading} failed={preview.failed}
                  hasMore={Boolean(preview.reading?.next)} canMark={canMarkPreview}
                  empty={!preview.reading?.posts.length} saving={savingCheckpoint}
                  storageError={preview.storageError} markDisabled={!checkpointReady || checkpointError}
                  onNext={preview.next} onRetry={preview.retry} onPause={preview.pause}
                  markProblem={preview.markProblem} onReview={preview.review} onMark={preview.mark} />
              )}
              {showOrdinaryFeed && (!allPosts && endOfCatchup || allPosts && !hasMore) && <View className="items-center py-10 bg-pond-surface rounded-2xl">
                <Text className="text-pond-accent text-xl mb-2">≈</Text>
                <Text className="text-pond-text font-heading font-semibold">{!allPosts && newPosts.length === 0 ? 'You’re all caught up.' : 'A little space for the rest of your day.'}</Text>
                <Text className="text-pond-subtext font-body text-sm mt-2">{!allPosts && newPosts.length === 0 ? 'Older moments are always here when you want them.' : 'That’s the end of these moments. Take your time.'}</Text>
                {newPosts.length > 0 && checkpointReady && <Button isDisabled={savingCheckpoint || Boolean(feedError)} onPress={markCaughtUp} variant="outline" className="mt-4 rounded-full"><ButtonText>{savingCheckpoint ? 'Saving your place…' : 'Mark caught up'}</ButtonText></Button>}
                {!allPosts && <Pressable accessibilityRole="button" onPress={() => setAllPosts(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginTop: 8 }}><Text style={{ color: palette.accent }}>Browse older moments</Text></Pressable>}
              </View>}
              {canLoadMore && <View className="min-h-[44px] items-center justify-center">
                {feedError && failedOffset.current > 0 ? (
                  <View accessibilityRole="alert" className="items-center gap-2 p-3 bg-pond-surface rounded-2xl">
                    <Text className="text-sm text-pond-text-soft">{feedError}</Text>
                    <Button variant="outline" onPress={() => void loadOlderPosts(failedOffset.current)}>
                      <ButtonText>Try again</ButtonText>
                    </Button>
                  </View>
                ) : loadingMore && <ActivityIndicator accessibilityLabel="Loading older posts" color={palette.accent} />}
              </View>}
            </>
          ) : null}

          {showOrdinaryFeed && !loading && !feedError && posts.length === 0 && (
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
      <View pointerEvents="none" className="h-20 shrink-0 lg:hidden" />
    </Container>
  );
}
