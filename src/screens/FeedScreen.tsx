import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, RefreshControl, Platform, LayoutAnimation, UIManager, ActivityIndicator, Pressable } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import WelcomeCard from '../components/WelcomeCard';
import { CatchupPreviewControls, CatchupPreviewEntry } from '../components/CatchupPreviewControls';
import FeedHeader from '../components/FeedHeader';
import CreatePostBox from '../components/CreatePostBox';
import PostCard from '../components/PostCard';
import { Button, ButtonText } from '../components/ui';
import { catchupPosts, comparePostTimes, reachedCheckpoint } from '../lib/catchup';
import { useCatchup } from '../lib/useCatchup';
import { useCatchupPreview } from '../lib/useCatchupPreview';
import { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { createReactionHandlers, getPostReactionSummaries } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { getFeedPage } from '../lib/feed';
import { getPostCommentsBatch } from '../lib/comments';

const POSTS_PER_PAGE = 10;
const dayHeading = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function FeedScreen(props: ScreenProps<'Feed'>) {
  const { user } = useAuth();
  return user ? <AccountFeed key={user.id} {...props} accountId={user.id} /> : null;
}

function AccountFeed({ navigation, accountId }: ScreenProps<'Feed'> & { accountId: string }) {
  const { user } = useAuth();
  const { palette, motionScale } = usePondTheme();
  const focused = useIsFocused();
  const [refreshing, setRefreshing] = useState(false);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [showRefreshButton, setShowRefreshButton] = useState(false);
  const [refreshingFeed, setRefreshingFeed] = useState(false);
  const [noNewPosts, setNoNewPosts] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [allPosts, setAllPosts] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [postVersion, setPostVersion] = useState(0);
  const [ordinaryFeedEnabled, setOrdinaryFeedEnabled] = useState(() =>
    Platform.OS !== 'web' || typeof window === 'undefined' || new URLSearchParams(window.location.search).get('catchup') !== 'preview'
  );

  const nextOffset = useRef<number | null>(null);
  const scroll = useRef({ height: 0, content: 0, y: 0 });
  const failedOffset = useRef(0);
  const pendingRefresh = useRef(false);
  const requestInFlight = useRef(false);
  const postsRef = useRef<PostWithProfile[]>([]);
  const motionAllowed = useRef(motionScale > 0);
  motionAllowed.current = motionScale > 0;
  postsRef.current = posts;

  const { checkpoint, ready: checkpointReady, failed: checkpointError, saving: savingCheckpoint, sync, markPreview } = useCatchup(accountId);
  const preview = useCatchupPreview(accountId, checkpoint, markPreview);
  const inPreview = preview.open && !allPosts;
  const showOrdinaryFeed = ordinaryFeedEnabled && !inPreview;
  const canMarkPreview = Boolean(preview.reading?.through && !preview.reading.next);
  const visibleReactions = inPreview ? preview.reactions : postReactions;
  const visibleComments = inPreview ? preview.comments : postComments;
  const reactionHandlers = createReactionHandlers(user, inPreview ? preview.setReactions : setPostReactions);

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

  const fetchPosts = useCallback(async (forceRefresh = false, offset = 0, shouldAnimate = false): Promise<PostWithProfile[] | null> => {
    if (!user || !ordinaryFeedEnabled) return null;
    if (requestInFlight.current) {
      if (forceRefresh) pendingRefresh.current = true;
      return null;
    }
    requestInFlight.current = true;
    nextOffset.current = null;
    setFeedError(null);
    try {
      const fetched = await getFeedPage(offset, POSTS_PER_PAGE);
      const merge = offset > 0 && postsRef.current.length > 0 && !forceRefresh;
      const mergedMap = new Map<string, PostWithProfile>();
      if (merge) postsRef.current.forEach(p => mergedMap.set(p.id, p));
      fetched.forEach(p => mergedMap.set(p.id, p));
      const finalPosts = merge
        ? Array.from(mergedMap.values()).sort((a, b) => comparePostTimes(b.created_at, a.created_at))
        : fetched;
      const ids = (merge ? fetched : finalPosts).map(p => p.id);
      if (shouldAnimate && motionAllowed.current) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      const [rMap, cMap] = await Promise.all([getPostReactionSummaries(ids), getPostCommentsBatch(ids)]);
      setHasMore(fetched.length === POSTS_PER_PAGE);
      nextOffset.current = fetched.length === POSTS_PER_PAGE ? offset + fetched.length : null;
      postsRef.current = finalPosts;
      setPosts(finalPosts);
      setPostReactions(prev => merge ? { ...prev, ...rMap } : rMap);
      setPostComments(prev => merge ? { ...prev, ...cMap } : cMap);
      return finalPosts;
    } catch (error) {
      console.error('Error fetching posts:', error);
      failedOffset.current = offset;
      setFeedError(offset > 0 ? 'Older posts could not be loaded. Your place is saved.' : 'The pond could not be refreshed. Please try again.');
      return null;
    } finally {
      requestInFlight.current = false;
      setLoading(false);
      if (pendingRefresh.current) { pendingRefresh.current = false; void fetchPosts(true, 0); }
    }
  }, [user, ordinaryFeedEnabled]);

  useEffect(() => { void fetchPosts(false, 0); }, [fetchPosts]);
  useEffect(() => {
    const t = setTimeout(() => setShowRefreshButton(true), 60_000);
    return () => clearTimeout(t);
  }, [posts]);
  const seenFocus = useRef(false);
  useEffect(() => navigation.addListener('focus', () => {
    if (tourOpen) setTourOpen(false);
    if (seenFocus.current) void fetchPosts(true, 0);
    else seenFocus.current = true;
  }), [navigation, tourOpen, fetchPosts]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setShowRefreshButton(false);
    await Promise.all([fetchPosts(true, 0), sync()]);
    setRefreshing(false);
  }, [fetchPosts, sync]);

  const handleRefreshFeed = async () => {
    setRefreshingFeed(true);
    setNoNewPosts(false);
    const prevCount = posts.length, prevTop = posts[0]?.id;
    const [refreshed] = await Promise.all([fetchPosts(true, 0), sync()]);
    setRefreshingFeed(false);
    if (!refreshed) return;
    if (refreshed.length === prevCount && refreshed[0]?.id === prevTop) {
      setNoNewPosts(true);
      setTimeout(() => { setNoNewPosts(false); setShowRefreshButton(false); }, 3000);
    } else setShowRefreshButton(false);
  };

  const loadOlderPosts = async (offset: number) => {
    if (requestInFlight.current) return;
    setLoadingMore(true);
    await fetchPosts(false, offset);
    setLoadingMore(false);
  };

  const loadNearEnd = () => {
    const { height, content, y } = scroll.current;
    if (!focused || loading || (!checkpointReady && !checkpointError) || !canLoadMore || feedError || height <= 0 || content <= 0 || nextOffset.current === null) return;
    if (content - height - y <= height * 0.6) void loadOlderPosts(nextOffset.current);
  };

  const markCaughtUp = async () => {
    const through = posts[0]?.created_at;
    if (through && !savingCheckpoint && await sync(through)) setAllPosts(false);
  };

  const showPreviewEntry = !inPreview && preview.storageReady && ((Platform.OS !== 'web' && !allPosts) || (Platform.OS === 'web' && !ordinaryFeedEnabled));

  return (
    <PondScreen variant="content" className="flex-1 bg-pond-page">
      <FeedHeader
        onNavigateToSettings={() => navigation.navigate('Settings')}
        onNavigateToSearch={q => navigation.navigate('SearchResults', { query: q })}
        onNavigateToNotifications={() => navigation.navigate('Notifications')}
      />
      <PondScrollView
        testID="feed-timeline"
        className="flex-1"
        onLayout={({ nativeEvent }) => { scroll.current.height = nativeEvent.layout.height; loadNearEnd(); }}
        onContentSizeChange={(_, h) => { scroll.current.content = h; loadNearEnd(); }}
        onScroll={({ nativeEvent }) => {
          scroll.current = { y: nativeEvent.contentOffset.y, content: nativeEvent.contentSize.height, height: nativeEvent.layoutMeasurement.height };
          loadNearEnd();
        }}
        contentContainerStyle={{ alignItems: 'center' }}
        refreshControl={showOrdinaryFeed ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} /> : undefined}
      >
        <View className="w-full max-w-3xl px-4 py-6">
          <WelcomeCard postVersion={postVersion} onOpen={p => { setTourOpen(true); navigation.navigate('WelcomeTour', p); }} />
          {!tourOpen && <CreatePostBox onPostCreated={() => { setPostVersion(v => v + 1); setShowRefreshButton(false); void fetchPosts(true, 0, true); }} />}

          {showPreviewEntry && (
            <View className="w-full max-w-3xl px-4" style={{ marginBottom: 8 }}>
              <CatchupPreviewEntry canResume={preview.canResume} disabled={!checkpointReady || checkpointError || preview.loading || savingCheckpoint} onResume={preview.resumeReading} onStart={preview.start} />
            </View>
          )}
          {!ordinaryFeedEnabled && (
            <View className="w-full max-w-3xl px-4" style={{ marginBottom: 8 }}>
              <Button variant="outline" onPress={() => { preview.close(); setOrdinaryFeedEnabled(true); }}><ButtonText>Back to feed</ButtonText></Button>
            </View>
          )}
          {inPreview && preview.reading?.anchorLost && (
            <Text accessibilityRole="alert" style={{ color: palette.subtext }}>
              {preview.reading.posts.length ? 'Your saved moment is unavailable. Here’s the next older moment.' : 'Your saved moment is unavailable. There are no older new moments.'}
            </Text>
          )}
          {checkpointError && (
            <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: palette.danger, fontSize: 12 }}>Your reading progress couldn’t sync.</Text>
              <Pressable accessibilityRole="button" onPress={() => void sync()} style={{ padding: 12 }}><Text style={{ color: palette.accent }}>Retry reading progress</Text></Pressable>
            </View>
          )}

          {showOrdinaryFeed && posts.length > 0 && showRefreshButton && (
            <Animated.View entering={motionScale ? FadeIn.duration(800).delay(200) : undefined} exiting={motionScale ? FadeOut.duration(400) : undefined} style={{ marginBottom: 24, alignItems: 'center' }}>
              {refreshingFeed ? (
                <View className="flex-row items-center gap-2 px-4 py-2 bg-pond-surface rounded-full">
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text className="text-pond-subtext text-sm font-medium">Checking...</Text>
                </View>
              ) : noNewPosts ? (
                <View className="px-6 py-2 bg-pond-surface-muted rounded-full border border-pond-border-light">
                  <Text className="text-pond-subtext text-sm font-medium">No new posts yet!</Text>
                </View>
              ) : (
                <Button onPress={handleRefreshFeed} size="sm" className="rounded-full shadow-soft" style={{ paddingHorizontal: 24, minWidth: 'auto' }}>
                  <ButtonText className="text-sm font-medium">Check for New Posts</ButtonText>
                </Button>
              )}
            </Animated.View>
          )}

          {showOrdinaryFeed && feedError && failedOffset.current === 0 && (
            <View accessibilityRole="alert" className="bg-pond-surface border border-pond-border rounded-2xl p-5 mb-5">
              <Text className="text-pond-text font-body mb-3">{feedError}</Text>
              <Button isDisabled={refreshing || loadingMore || refreshingFeed} variant="outline" onPress={onRefresh}><ButtonText className="text-pond-accent">Try again</ButtonText></Button>
            </View>
          )}

          {showOrdinaryFeed && (loading || (!checkpointReady && !checkpointError)) ? (
            <View className="py-8 bg-pond-surface rounded-2xl"><Text className="text-pond-subtext text-center text-base">Loading posts...</Text></View>
          ) : (inPreview || (showOrdinaryFeed && posts.length > 0)) ? (
            <>
              {days.map(day => (
                <View key={day.date}>
                  <View className="flex-row items-center gap-3 mt-2 mb-4">
                    <Text accessibilityRole="header" className="shrink text-base font-heading font-semibold text-pond-text-soft bg-pond-surface rounded-full px-3 py-1">{day.date}</Text>
                    <View className="flex-1 h-px bg-pond-border" />
                  </View>
                  {day.posts.map(post => (
                    <PostCard
                      key={post.id} post={post} currentUserId={user?.id}
                      reactions={visibleReactions[post.id] || []} commentPreview={visibleComments[post.id]}
                      onAddReaction={e => reactionHandlers.onAdd(post.id, e)} onRemoveReaction={e => reactionHandlers.onRemove(post.id, e)}
                    />
                  ))}
                </View>
              ))}
              {inPreview && (preview.paused ? (
                <View className="items-center gap-3 py-8 bg-pond-surface rounded-2xl">
                  <Text accessibilityLiveRegion="polite" className="text-center text-pond-text-soft">{preview.storageError ? 'Your place couldn’t be saved on this device.' : 'Your place is saved.'}</Text>
                  <CatchupPreviewEntry canResume={preview.canResume} disabled={!checkpointReady || checkpointError || savingCheckpoint} onResume={preview.resumeReading} onStart={preview.start} />
                </View>
              ) : (
                <CatchupPreviewControls
                  loading={preview.loading} failed={preview.failed} hasMore={Boolean(preview.reading?.next)}
                  canMark={canMarkPreview} empty={!preview.reading?.posts.length} saving={savingCheckpoint}
                  storageError={preview.storageError} markDisabled={!checkpointReady || checkpointError}
                  onNext={preview.next} onRetry={preview.retry} onPause={preview.pause}
                  markProblem={preview.markProblem} onReview={preview.review} onMark={preview.mark}
                />
              ))}
              {showOrdinaryFeed && ((!allPosts && endOfCatchup) || (allPosts && !hasMore)) && (
                <View className="items-center py-10 bg-pond-surface rounded-2xl">
                  <Text className="text-pond-accent text-xl mb-2">≈</Text>
                  <Text className="text-pond-text font-heading font-semibold">{!allPosts && !newPosts.length ? 'You’re all caught up.' : 'A little space for the rest of your day.'}</Text>
                  <Text className="text-pond-subtext font-body text-sm mt-2">{!allPosts && !newPosts.length ? 'Older moments are always here when you want them.' : 'That’s the end of these moments. Take your time.'}</Text>
                  {newPosts.length > 0 && checkpointReady && (
                    <Button isDisabled={savingCheckpoint || Boolean(feedError)} onPress={markCaughtUp} variant="outline" className="mt-4 rounded-full">
                      <ButtonText>{savingCheckpoint ? 'Saving your place…' : 'Mark caught up'}</ButtonText>
                    </Button>
                  )}
                  {!allPosts && (
                    <Pressable accessibilityRole="button" onPress={() => setAllPosts(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginTop: 8 }}>
                      <Text style={{ color: palette.accent }}>Browse older moments</Text>
                    </Pressable>
                  )}
                </View>
              )}
              {canLoadMore && (
                <View className="min-h-[44px] items-center justify-center">
                  {feedError && failedOffset.current > 0 ? (
                    <View accessibilityRole="alert" className="items-center gap-2 p-3 bg-pond-surface rounded-2xl">
                      <Text className="text-sm text-pond-text-soft">{feedError}</Text>
                      <Button variant="outline" onPress={() => void loadOlderPosts(failedOffset.current)}><ButtonText>Try again</ButtonText></Button>
                    </View>
                  ) : loadingMore && <ActivityIndicator accessibilityLabel="Loading older posts" color={palette.accent} />}
                </View>
              )}
            </>
          ) : null}

          {showOrdinaryFeed && !loading && !feedError && !posts.length && (
            <View className="py-16 bg-pond-surface rounded-3xl border border-pond-border-light p-10 shadow-soft text-center">
              <Text className="text-pond-text text-center text-xl font-heading font-semibold mb-3">The pond is quiet.</Text>
              <Text className="text-pond-subtext text-center text-base leading-relaxed">Add friends to see their posts here.{'\n'}Use the search bar to find people!</Text>
              <Button className="mt-5 self-center" onPress={() => navigation.navigate('Invites')}><ButtonText>Invite a friend</ButtonText></Button>
            </View>
          )}
        </View>
      </PondScrollView>
      <View pointerEvents="none" className="h-20 shrink-0 lg:hidden" />
    </PondScreen>
  );
}