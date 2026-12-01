import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform, TextInput, useWindowDimensions } from 'react-native';
import Avatar from '../components/Avatar';
import LazyImage from '../components/LazyImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../lib/AuthContext';
import LoadingFrog from '../components/LoadingFrog';
import { supabase } from '../lib/supabase';
import { Post, PostCommentPreview, ReactionGroup } from '../types/database';
import { deletePostImage, uploadPostImage } from '../lib/storage';
import ImageGallery from '../components/ImageGallery';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import PostReactions from '../components/PostReactions';
import PostContent from '../components/PostContent';
import PostCard from '../components/PostCard';
import ProfilePosts from '../components/ProfilePosts';
import { getProfilePosts } from '../lib/profilePosts';
import { getPostReactions, getPostReactionSummaries, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { getPostCommentsBatch } from '../lib/comments';
import { getFriendsCount } from '../lib/friendships';
import PostingHistoryChart from '../components/PostingHistoryChart';
import { getContributionData } from '../lib/postingHistory';
import { ContributionDay } from '../types/database';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function ProfileScreen({ navigation }: ScreenProps<'Profile'>) {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const { width } = useWindowDimensions();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editImageUrls, setEditImageUrls] = useState<string[]>([]);
  const [newImageUris, setNewImageUris] = useState<string[]>([]);
  const savingPost = useRef(false);
  const [isSavingPost, setIsSavingPost] = useState(false);
  const [friendsCount, setFriendsCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [showEmail, setShowEmail] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [postComments, setPostComments] = useState<Record<string, PostCommentPreview>>({});
  const [contributionData, setContributionData] = useState<ContributionDay[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'activity' | 'network'>('posts');
  const lastLightweightRefreshRef = useRef(0);

  const MAX_IMAGES = 5;
  const MAX_FRIENDS = 100;

  const onNavigateToFriendRequests = () => navigation.navigate('FriendRequests');
  const onNavigateToInvites = () => navigation.navigate('Invites');
  const onNavigateToFriends = () => navigation.navigate('Friends');

  // Detect if user is on mobile (width < 768px, typical mobile breakpoint)
  const isMobile = width < 768;

  const displayName = profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';
  const email = user?.email || '';
  const joinedDate = user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Recently';


  const fetchUserPosts = useCallback(async () => {
    if (!user?.id) return;

    try {
      const nextPosts = await getProfilePosts(user.id);
      setPosts(nextPosts);

      const postIds = nextPosts.map(post => post.id);
      const [reactionsMap, commentsMap] = await Promise.all([
        getPostReactionSummaries(postIds),
        getPostCommentsBatch(postIds),
      ]);

      setPostReactions(reactionsMap);
      setPostComments(commentsMap);
    } catch (error: any) {
      console.error('Error fetching user posts:', error);
      toast.showError('Failed to load posts: ' + error.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  const fetchFriendsCount = useCallback(async () => {
    if (!user?.id) return;

    try {
      const count = await getFriendsCount(user.id);
      setFriendsCount(count);
    } catch (error: any) {
      console.error('Error fetching friends count:', error);
    }
  }, [user?.id]);

  const fetchPendingRequestsCount = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Count pending requests where user is NOT the requester
      const { count, error } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`)
        .neq('requester_id', user.id);

      if (error) throw error;

      setPendingRequestsCount(count || 0);
    } catch (error: any) {
      console.error('Error fetching pending requests count:', error);
    }
  }, [user?.id]);

  const loadProfileSettings = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data: settingsData, error: settingsError } = await supabase
        .from('profile_settings')
        .select('show_email')
        .eq('user_id', user.id)
        .single();

      if (settingsError) throw settingsError;

      if (settingsData?.show_email !== undefined) {
        setShowEmail(settingsData.show_email);
      }
    } catch (error) {
      console.error('Error loading profile data:', error);
    }
  }, [user?.id]);

  const fetchContributionData = useCallback(async () => {
    if (!user?.id) return;

    try {
      const data = await getContributionData(user.id);
      setContributionData(data);
    } catch (error) {
      console.error("Error fetching contribution data:", error);
    }
  }, [user?.id]);

  useEffect(() => {
    const loadData = async () => {
      try {
        await Promise.all([
          fetchUserPosts(),
          fetchFriendsCount(),
          fetchPendingRequestsCount(),
          loadProfileSettings(),
          fetchContributionData(),
          refreshProfile(),
        ]);
      } catch (error: any) {
        console.error('Error loading profile screen data:', error);
        // AuthContext handles authentication errors automatically
      }
    };

    if (user) {
      loadData();
    }
  }, [user?.id, fetchUserPosts, fetchFriendsCount, fetchPendingRequestsCount, loadProfileSettings, fetchContributionData, refreshProfile]);

  // Add page visibility detection to refresh data when tab becomes visible
  useEffect(() => {
    if (Platform.OS === 'web' && user) {
      const handleVisibilityChange = async () => {
        if (document.visibilityState === 'visible') {
          const now = Date.now();
          if (now - lastLightweightRefreshRef.current < 60_000) {
            return;
          }

          lastLightweightRefreshRef.current = now;
          await Promise.all([
            fetchFriendsCount(),
            fetchPendingRequestsCount(),
            loadProfileSettings(),
            refreshProfile(),
          ]);
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }, [user?.id, fetchFriendsCount, fetchPendingRequestsCount, loadProfileSettings, refreshProfile]);

  const handleDeletePost = async (postId: string, imageUrls?: string | string[]) => {
    if (!user) return;

    const confirmed = await showConfirm(
      'Delete Post',
      'Delete this post and its comments and reactions? You can’t restore it. Any attached photos disappear from the post immediately. Removing the stored files can take longer. Daily posting counts and earlier comment notifications can remain.'
    );
    if (!confirmed) return;

    try {
      // Commit the row deletion before removing files still referenced by it.
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId)
        .select('id')
        .single();

      if (error) {
        throw error;
      }

      // Update local state
      setPosts(prev => prev.filter(post => post.id !== postId));

      toast.showSuccess('Post deleted successfully');
      if (imageUrls) {
        const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
        const cleanup = await Promise.allSettled(urls.map(url => deletePostImage(url, user.id)));
        if (cleanup.some(result => result.status === 'rejected')) {
          toast.showWarning('Post deleted, but some stored photos could not be removed.');
        }
      }
    } catch (error: any) {
      console.error('Error deleting post:', error);
      toast.showError('Failed to delete post: ' + error.message);
    }
  };

  const startEditPost = (post: Post) => {
    if (savingPost.current) return;
    setEditingPostId(post.id);
    setEditContent(post.content);

    // Initialize with existing images
    const existingImages = post.image_url
      ? (Array.isArray(post.image_url) ? post.image_url : [post.image_url])
      : [];
    setEditImageUrls(existingImages);
    setNewImageUris([]);
  };

  const cancelEdit = () => {
    if (savingPost.current) return;
    setEditingPostId(null);
    setEditContent('');
    setEditImageUrls([]);
    setNewImageUris([]);
  };

  const removeExistingImage = (index: number) => {
    setEditImageUrls(prev => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImageUris(prev => prev.filter((_, i) => i !== index));
  };

  const pickImageForEdit = async () => {
    const totalImages = editImageUrls.length + newImageUris.length;

    if (totalImages >= MAX_IMAGES) {
      toast.showWarning(`You can only add up to ${MAX_IMAGES} images per post`);
      return;
    }

    // Request permission
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        toast.showError('Sorry, we need camera roll permissions to upload images!');
        return;
      }
    }

    // Launch image picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: MAX_IMAGES - totalImages,
    });

    if (!result.canceled && result.assets) {
      const newUris = result.assets.map(asset => asset.uri);
      setNewImageUris(prev => [...prev, ...newUris].slice(0, MAX_IMAGES - editImageUrls.length));
    }
  };

  const handleSaveEdit = async (postId: string) => {
    if (savingPost.current) return;
    if (editContent.trim().length === 0 && editImageUrls.length === 0 && newImageUris.length === 0 && !posts.find(post => post.id === postId)?.event_title) {
      toast.showError('Post must have content or images');
      return;
    }

    if (!user) return;
    savingPost.current = true;
    setIsSavingPost(true);

    try {
      // Find the original post to compare images
      const originalPost = posts.find(p => p.id === postId);
      if (!originalPost) return;

      const originalImageUrls = originalPost.image_url
        ? (Array.isArray(originalPost.image_url) ? originalPost.image_url : [originalPost.image_url])
        : [];

      // Retain removed images until the replacement row is committed.
      const imagesToDelete = originalImageUrls.filter(url => !editImageUrls.includes(url));

      // Upload new images
      let uploadedNewImages: string[] = [];
      if (newImageUris.length > 0) {
        console.log(`Uploading ${newImageUris.length} new images...`);
        const uploadPromises = newImageUris.map(uri => uploadPostImage(uri, user.id));
        uploadedNewImages = await Promise.all(uploadPromises);
        console.log('New images uploaded:', uploadedNewImages);
      }

      // Combine existing (non-deleted) images with newly uploaded ones
      const finalImageUrls = [...editImageUrls, ...uploadedNewImages];
      const imageUrlValue = finalImageUrls.length > 0 ? finalImageUrls : null;

      // Update post in database
      const { error } = await supabase
        .from('posts')
        .update({
          content: editContent.trim(),
          image_url: imageUrlValue,
        })
        .eq('id', postId)
        .select('id')
        .single();

      if (error) {
        throw error;
      }

      // Update local state
      setPosts(prev => prev.map(post =>
        post.id === postId
          ? { ...post, content: editContent.trim(), image_url: imageUrlValue as any }
          : post
      ));

      setEditingPostId(null);
      setEditContent('');
      setEditImageUrls([]);
      setNewImageUris([]);
      const cleanup = await Promise.allSettled(imagesToDelete.map(url => deletePostImage(url, user.id)));
      if (cleanup.some(result => result.status === 'rejected')) {
        toast.showWarning('Post saved, but some old stored photos could not be removed.');
      }
    } catch (error: any) {
      console.error('Error updating post:', error);
      toast.showError('Failed to update post: ' + error.message);
    } finally {
      savingPost.current = false;
      setIsSavingPost(false);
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

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button and settings */}
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4 flex-row justify-between items-center">
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Back to Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity accessibilityLabel="Settings" onPress={() => navigation.navigate('Settings')} className="p-2">
          <Text className="text-2xl">⚙️</Text>
        </TouchableOpacity>
      </View>

      <PondScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">

          {/* PROFILE HERO */}
          <View className="items-center mb-8 bg-pond-surface border border-pond-border rounded-3xl px-6 py-8 shadow-soft">
            <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="xl" className="mb-4 shadow-soft" />
            <Text className="text-3xl font-heading font-bold text-pond-text mb-1">{displayName}</Text>
            {showEmail && <Text className="text-pond-subtext text-sm mb-2">{email}</Text>}

            {profile?.bio ? (
              <Text className="text-pond-text text-center text-base max-w-md mx-auto mb-4 leading-6 font-body">
                {profile.bio}
              </Text>
            ) : (
              <Text className="text-pond-subtext text-center text-sm italic mb-4">
                No bio yet
              </Text>
            )}

            <View className="flex-row items-center gap-8 mt-2">
              <View className="items-center">
                <Text className="text-xl font-heading font-bold text-pond-accent">{posts.length}</Text>
                <Text className="text-pond-subtext text-xs uppercase tracking-wider">Posts</Text>
              </View>
              <View className="w-px h-8 bg-pond-sand/50" />
              <Pressable onPress={onNavigateToFriends}>
                {({ pressed, hovered }: any) => (
                  <View className="items-center">
                    <Text className="text-xl font-heading font-bold text-pond-accent">
                      {friendsCount}
                    </Text>
                    <Text
                      className="text-xs uppercase tracking-wider"
                      style={{
                        color: pressed || hovered ? palette.accent : palette.subtext,
                        textDecorationLine: pressed || hovered ? 'underline' : 'none',
                      }}
                    >
                      Friends
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          {/* TABS */}
          <View className="flex-row border-b border-pond-sand-subtle mb-6">
            <TouchableOpacity
              onPress={() => setActiveTab('posts')}
              className={`flex-1 py-3 border-b-2 transition-colors duration-gentle ${activeTab === 'posts' ? 'border-pond-accent' : 'border-transparent'}`}
            >
              <Text className={`text-center font-medium ${activeTab === 'posts' ? 'text-pond-text' : 'text-pond-subtext-light'}`}>
                Posts
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setActiveTab('activity')}
              className={`flex-1 py-3 border-b-2 transition-colors duration-gentle ${activeTab === 'activity' ? 'border-pond-accent' : 'border-transparent'}`}
            >
              <Text className={`text-center font-medium ${activeTab === 'activity' ? 'text-pond-text' : 'text-pond-subtext-light'}`}>
                Activity
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setActiveTab('network')}
              className={`flex-1 py-3 border-b-2 transition-colors duration-gentle ${activeTab === 'network' ? 'border-pond-accent' : 'border-transparent'}`}
            >
              <View className="flex-row justify-center items-center">
                <Text className={`text-center font-medium ${activeTab === 'network' ? 'text-pond-text' : 'text-pond-subtext-light'}`}>
                  Network
                </Text>
                {pendingRequestsCount > 0 && (
                  <View className="ml-2 bg-pond-warm w-2 h-2 rounded-full" />
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* TAB CONTENT */}
          <View className="min-h-[300px]">

            {/* POSTS TAB */}
            {activeTab === 'posts' && (
              <View>
                {loading ? (
                  <View className="py-12">
                    <Text className="text-pond-subtext text-center">Loading posts...</Text>
                  </View>
                ) : (
                  <ProfilePosts posts={posts} emptyState={
                    <View className="py-12 bg-pond-surface rounded-3xl border border-pond-sand/30 items-center p-8">
                      <Text className="text-4xl mb-4">📝</Text>
                      <LoadingFrog message="No posts yet." showQuote={true} />
                      <Text className="text-pond-subtext text-center">
                        Share your thoughts with the pond! Your posts will appear here.
                      </Text>
                    </View>
                  } renderPost={post => (
                    <View key={post.id} className="mb-6">
                      <PostCard
                        post={{
                          ...post,
                          profiles: {
                            id: user?.id || '',
                            display_name: displayName,
                            avatar_url: profile?.avatar_url || undefined,
                            created_at: '',
                            updated_at: ''
                          }
                        }}
                        currentUserId={user?.id}
                        reactions={postReactions[post.id] || []}
                        commentPreview={postComments[post.id]}
                        onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                        onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                        onEdit={startEditPost}
                        onDelete={handleDeletePost}
                        onPinChange={(id, pinned) => setPosts(current => current.map(item =>
                          item.id === id ? { ...item, is_pinned: pinned } : item))}
                      />

                      {/* Edit Mode Overlay */}
                      {editingPostId === post.id && (
                        <View className="bg-pond-surface border border-pond-accent rounded-xl p-4 mt-2 mb-4 shadow-soft">
                          <Text className="text-pond-text font-bold mb-2">Editing Post</Text>
                          <TextInput
                            className="border border-pond-sand bg-pond-page px-3 py-2 text-sm min-h-[100px] mb-3 text-pond-text rounded-xl"
                            value={editContent}
                            editable={!isSavingPost}
                            onChangeText={setEditContent}
                            multiline
                            textAlignVertical="top"
                            placeholder="Post content..."
                            placeholderTextColor={palette.subtextLight}
                          />

                          {/* Image editing UI would go here - simplified for brevity */}
                          <View className="flex-row gap-2 mt-2">
                            <TouchableOpacity
                              onPress={cancelEdit}
                              disabled={isSavingPost}
                              className="flex-1 border border-pond-sand px-3 py-2 rounded-full"
                            >
                              <Text className="text-pond-text text-sm text-center">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleSaveEdit(post.id)}
                              disabled={isSavingPost}
                              className="flex-1 bg-pond-action px-3 py-2 rounded-full"
                              style={{ backgroundColor: palette.action }}
                            >
                              <Text className="text-pond-on-accent text-sm font-semibold text-center">Save Changes</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  )} />
                )}
              </View>
            )}

            {/* ACTIVITY TAB */}
            {activeTab === 'activity' && (
              <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
                <Text className="text-pond-text text-lg font-heading font-semibold mb-4">Contribution History</Text>
                <PostingHistoryChart data={contributionData} />
              </View>
            )}

            {/* NETWORK TAB */}
            {activeTab === 'network' && (
              <View className="gap-4">
                <TouchableOpacity
                  onPress={onNavigateToFriendRequests}
                  className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs flex-row items-center justify-between hover:bg-pond-sand/10"
                >
                  <View>
                    <Text className="text-pond-text text-lg font-semibold mb-1">Friend Requests</Text>
                    <Text className="text-pond-subtext">Manage incoming requests</Text>
                  </View>
                  {pendingRequestsCount > 0 ? (
                    <View className="bg-pond-action px-3 py-1 rounded-full">
                      <Text className="text-pond-on-accent font-bold">{pendingRequestsCount} Pending</Text>
                    </View>
                  ) : (
                    <Text className="text-pond-subtext text-2xl">›</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onNavigateToInvites}
                  className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs flex-row items-center justify-between hover:bg-pond-sand/10"
                >
                  <View>
                    <Text className="text-pond-text text-lg font-semibold mb-1">Invite Codes</Text>
                    <Text className="text-pond-subtext">Invite friends to the pond</Text>
                  </View>
                  <Text className="text-pond-subtext text-2xl">›</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onNavigateToFriends}
                  className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs flex-row items-center justify-between hover:bg-pond-sand/10"
                >
                  <View>
                    <Text className="text-pond-text text-lg font-semibold mb-1">My Friends</Text>
                    <Text className="text-pond-subtext">View and manage your network</Text>
                  </View>
                  <Text className="text-pond-subtext text-2xl">›</Text>
                </TouchableOpacity>
              </View>
            )}

          </View>
        </View>
      </PondScrollView>
    </Container>
  );
}
