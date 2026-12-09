import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, Pressable, Platform, TextInput } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import LoadingFrog from '../components/LoadingFrog';
import PostCard from '../components/PostCard';
import ProfilePosts from '../components/ProfilePosts';
import PostingHistoryChart from '../components/PostingHistoryChart';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { ContributionDay, Post, PostCommentPreview, ReactionGroup } from '../types/database';
import { deletePostImage } from '../lib/storage';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import { getProfilePosts } from '../lib/profilePosts';
import { createReactionHandlers, getPostReactionSummaries } from '../lib/reactions';
import { getPostCommentsBatch } from '../lib/comments';
import { getFriendsCount } from '../lib/friendships';
import { getContributionData } from '../lib/postingHistory';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const TABS = ['posts', 'activity', 'network'] as const;

export default function ProfileScreen({ navigation }: ScreenProps<'Profile'>) {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ id: string; content: string; images: string[] } | null>(null);
  const [isSavingPost, setIsSavingPost] = useState(false);
  const [friendsCount, setFriendsCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [showEmail, setShowEmail] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [contributionData, setContributionData] = useState<ContributionDay[]>([]);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('posts');
  const savingPost = useRef(false);
  const lastRefresh = useRef(0);

  const displayName = profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';
  const reactions = createReactionHandlers(user, setPostReactions);

  const loadMeta = useCallback(async () => {
    if (!user?.id) return;
    const [count, reqs, settings] = await Promise.all([
      getFriendsCount(user.id).catch(() => null),
      supabase.from('friendships').select('*', { count: 'exact', head: true }).eq('status', 'pending')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`).neq('requester_id', user.id),
      supabase.from('profile_settings').select('show_email').eq('user_id', user.id).single(),
    ]);
    if (count !== null) setFriendsCount(count);
    if (!reqs.error) setPendingRequestsCount(reqs.count || 0);
    if (!settings.error && settings.data?.show_email !== undefined) setShowEmail(settings.data.show_email);
  }, [user?.id]);

  const loadPosts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const next = await getProfilePosts(user.id);
      setPosts(next);
      const ids = next.map(p => p.id);
      const [rMap, cMap] = await Promise.all([getPostReactionSummaries(ids), getPostCommentsBatch(ids)]);
      setPostReactions(rMap);
      setPostComments(cMap);
    } catch (e: any) {
      console.error('Error fetching user posts:', e);
      toast.showError('Failed to load posts: ' + e.message);
    } finally { setLoading(false); }
  }, [user?.id, toast]);

  useEffect(() => {
    if (!user?.id) return;
    void Promise.all([
      loadPosts(),
      loadMeta(),
      getContributionData(user.id).then(setContributionData).catch(e => console.error('Error fetching contribution data:', e)),
      refreshProfile(),
    ]);
  }, [user?.id, loadPosts, loadMeta, refreshProfile]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !user) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastRefresh.current < 60_000) return;
      lastRefresh.current = Date.now();
      void Promise.all([loadMeta(), refreshProfile()]);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user, loadMeta, refreshProfile]);

  const handleDeletePost = async (postId: string, imageUrls?: string | string[]) => {
    if (!user) return;
    const ok = await showConfirm('Delete Post', 'Delete this post and its comments and reactions? You can’t restore it. Any attached photos disappear from the post immediately. Removing the stored files can take longer. Daily posting counts and earlier comment notifications can remain.');
    if (!ok) return;
    try {
      const { error } = await supabase.from('posts').delete().eq('id', postId).select('id').single();
      if (error) throw error;
      setPosts(prev => prev.filter(p => p.id !== postId));
      toast.showSuccess('Post deleted successfully');
      if (imageUrls) {
        const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
        const res = await Promise.allSettled(urls.map(u => deletePostImage(u, user.id)));
        if (res.some(r => r.status === 'rejected')) toast.showWarning('Post deleted, but some stored photos could not be removed.');
      }
    } catch (e: any) {
      console.error('Error deleting post:', e);
      toast.showError('Failed to delete post: ' + e.message);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing || !user || savingPost.current) return;
    const orig = posts.find(p => p.id === editing.id);
    if (!orig) return;
    if (!editing.content.trim() && !editing.images.length && !orig.event_title) return toast.showError('Post must have content or images');
    savingPost.current = true;
    setIsSavingPost(true);
    try {
      const origImgs = orig.image_url ? (Array.isArray(orig.image_url) ? orig.image_url : [orig.image_url]) : [];
      const toDelete = origImgs.filter(u => !editing.images.includes(u));
      const imgVal = editing.images.length ? editing.images : null;
      const { error } = await supabase.from('posts').update({ content: editing.content.trim(), image_url: imgVal }).eq('id', editing.id).select('id').single();
      if (error) throw error;
      setPosts(prev => prev.map(p => p.id === editing.id ? { ...p, content: editing.content.trim(), image_url: imgVal as any } : p));
      setEditing(null);
      const res = await Promise.allSettled(toDelete.map(u => deletePostImage(u, user.id)));
      if (res.some(r => r.status === 'rejected')) toast.showWarning('Post saved, but some old stored photos could not be removed.');
    } catch (e: any) {
      console.error('Error updating post:', e);
      toast.showError('Failed to update post: ' + e.message);
    } finally { savingPost.current = false; setIsSavingPost(false); }
  };

  const networkLinks: [string, string, () => void, number?][] = [
    ['Friend Requests', 'Manage incoming requests', () => navigation.navigate('FriendRequests'), pendingRequestsCount],
    ['Invite Codes', 'Invite friends to the pond', () => navigation.navigate('Invites')],
    ['My Friends', 'View and manage your network', () => navigation.navigate('Friends')],
  ];

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader
        label="Back to Feed"
        onBack={() => navigation.goBack()}
        right={<TouchableOpacity accessibilityLabel="Settings" onPress={() => navigation.navigate('Settings')} className="p-2"><Text className="text-2xl">⚙️</Text></TouchableOpacity>}
      />
      <PondScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <View className="items-center mb-8 bg-pond-surface border border-pond-border rounded-3xl px-6 py-8 shadow-soft">
            <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="xl" className="mb-4 shadow-soft" />
            <Text className="text-3xl font-heading font-bold text-pond-text mb-1">{displayName}</Text>
            {showEmail && <Text className="text-pond-subtext text-sm mb-2">{user?.email || ''}</Text>}
            {profile?.bio
              ? <Text className="text-pond-text text-center text-base max-w-md mx-auto mb-4 leading-6 font-body">{profile.bio}</Text>
              : <Text className="text-pond-subtext text-center text-sm italic mb-4">No bio yet</Text>}
            <View className="flex-row items-center gap-8 mt-2">
              <View className="items-center">
                <Text className="text-xl font-heading font-bold text-pond-accent">{posts.length}</Text>
                <Text className="text-pond-subtext text-xs uppercase tracking-wider">Posts</Text>
              </View>
              <View className="w-px h-8 bg-pond-sand/50" />
              <Pressable onPress={() => navigation.navigate('Friends')}>
                {({ pressed, hovered }: any) => (
                  <View className="items-center">
                    <Text className="text-xl font-heading font-bold text-pond-accent">{friendsCount}</Text>
                    <Text className="text-xs uppercase tracking-wider" style={{ color: pressed || hovered ? palette.accent : palette.subtext, textDecorationLine: pressed || hovered ? 'underline' : 'none' }}>Friends</Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          <View className="flex-row border-b border-pond-sand-subtle mb-6">
            {TABS.map(tab => (
              <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} className={`flex-1 py-3 border-b-2 transition-colors duration-gentle ${activeTab === tab ? 'border-pond-accent' : 'border-transparent'}`}>
                <View className="flex-row justify-center items-center">
                  <Text className={`text-center font-medium capitalize ${activeTab === tab ? 'text-pond-text' : 'text-pond-subtext-light'}`}>{tab}</Text>
                  {tab === 'network' && pendingRequestsCount > 0 && <View className="ml-2 bg-pond-warm w-2 h-2 rounded-full" />}
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View className="min-h-[300px]">
            {activeTab === 'posts' && (loading
              ? <View className="py-12"><Text className="text-pond-subtext text-center">Loading posts...</Text></View>
              : <ProfilePosts
                  posts={posts}
                  emptyState={
                    <View className="py-12 bg-pond-surface rounded-3xl border border-pond-sand/30 items-center p-8">
                      <Text className="text-4xl mb-4">📝</Text>
                      <LoadingFrog message="No posts yet." showQuote />
                      <Text className="text-pond-subtext text-center">Share your thoughts with the pond! Your posts will appear here.</Text>
                    </View>
                  }
                  renderPost={post => (
                    <View key={post.id} className="mb-6">
                      <PostCard
                        post={{ ...post, profiles: { id: user?.id || '', display_name: displayName, avatar_url: profile?.avatar_url || undefined, created_at: '', updated_at: '' } }}
                        currentUserId={user?.id}
                        reactions={postReactions[post.id] || []}
                        commentPreview={postComments[post.id]}
                        onAddReaction={e => reactions.onAdd(post.id, e)}
                        onRemoveReaction={e => reactions.onRemove(post.id, e)}
                        onEdit={p => {
                          if (savingPost.current) return;
                          const imgs = p.image_url ? (Array.isArray(p.image_url) ? p.image_url : [p.image_url]) : [];
                          setEditing({ id: p.id, content: p.content, images: imgs });
                        }}
                        onDelete={handleDeletePost}
                        onPinChange={(id, pinned) => setPosts(cur => cur.map(i => i.id === id ? { ...i, is_pinned: pinned } : i))}
                      />
                      {editing?.id === post.id && (
                        <View className="bg-pond-surface border border-pond-accent rounded-xl p-4 mt-2 mb-4 shadow-soft">
                          <Text className="text-pond-text font-bold mb-2">Editing Post</Text>
                          <TextInput
                            className="border border-pond-sand bg-pond-page px-3 py-2 text-sm min-h-[100px] mb-3 text-pond-text rounded-xl"
                            value={editing.content} editable={!isSavingPost} multiline textAlignVertical="top"
                            onChangeText={c => setEditing(e => e && { ...e, content: c })}
                            placeholder="Post content..." placeholderTextColor={palette.subtextLight}
                          />
                          <View className="flex-row gap-2 mt-2">
                            <TouchableOpacity accessibilityRole="button" onPress={() => !savingPost.current && setEditing(null)} disabled={isSavingPost} className="flex-1 border border-pond-sand px-3 py-2 rounded-full">
                              <Text className="text-pond-text text-sm text-center">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity accessibilityRole="button" onPress={handleSaveEdit} disabled={isSavingPost} className="flex-1 bg-pond-action px-3 py-2 rounded-full" style={{ backgroundColor: palette.action }}>
                              <Text className="text-pond-on-accent text-sm font-semibold text-center">Save Changes</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  )}
                />)}

            {activeTab === 'activity' && (
              <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
                <Text className="text-pond-text text-lg font-heading font-semibold mb-4">Contribution History</Text>
                <PostingHistoryChart data={contributionData} />
              </View>
            )}

            {activeTab === 'network' && (
              <View className="gap-4">
                {networkLinks.map(([title, sub, onPress, badge]) => (
                  <TouchableOpacity key={title} onPress={onPress} className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs flex-row items-center justify-between">
                    <View>
                      <Text className="text-pond-text text-lg font-semibold mb-1">{title}</Text>
                      <Text className="text-pond-subtext">{sub}</Text>
                    </View>
                    {badge ? <View className="bg-pond-action px-3 py-1 rounded-full"><Text className="text-pond-on-accent font-bold">{badge} Pending</Text></View> : <Text className="text-pond-subtext text-2xl">›</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </PondScrollView>
    </PondScreen>
  );
}
