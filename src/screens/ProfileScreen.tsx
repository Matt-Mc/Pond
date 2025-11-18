import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform, TextInput, useWindowDimensions } from 'react-native';
import Avatar from '../components/Avatar';
import LazyImage from '../components/LazyImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../lib/AuthContext';
import { supabase, ensureConnection } from '../lib/supabase';
import { Post, ReactionGroup } from '../types/database';
import { deletePostImage, uploadPostImage } from '../lib/storage';
import ImageGallery from '../components/ImageGallery';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import PostReactions from '../components/PostReactions';
import PostContent from '../components/PostContent';
import { getPostReactions, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { getFriendsCount } from '../lib/friendships';
import PostingHistoryChart from '../components/PostingHistoryChart';
import { getContributionData } from '../lib/postingHistory';
import { ContributionDay } from '../types/database';

interface ProfileScreenProps {
  onBack: () => void;
  onNavigateToSettings: () => void;
  onNavigateToFriendRequests: () => void;
  onNavigateToFriends: () => void;
  onNavigateToInvites: () => void;
}

export default function ProfileScreen({ onBack, onNavigateToSettings, onNavigateToFriendRequests, onNavigateToFriends, onNavigateToInvites }: ProfileScreenProps) {
  const { user } = useAuth();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editImageUrls, setEditImageUrls] = useState<string[]>([]);
  const [newImageUris, setNewImageUris] = useState<string[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(true);
  const [postReactions, setPostReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [contributionData, setContributionData] = useState<ContributionDay[]>([]);
  const [showPosts, setShowPosts] = useState(true);
  const [showActivity, setShowActivity] = useState(true);
  const MAX_IMAGES = 5;
  const MAX_FRIENDS = 100;

  // Detect if user is on mobile (width < 768px, typical mobile breakpoint)
  const isMobile = width < 768;

  const displayName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';
  const email = user?.email || '';
  const joinedDate = user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Recently';

  
  const fetchUserPosts = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('user_id', user.id)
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

  const loadProfileData = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Load profile data (public info)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('avatar_url, bio')
        .eq('id', user.id)
        .single();

      if (profileError) throw profileError;

      if (profileData?.avatar_url) {
        setAvatarUrl(profileData.avatar_url);
      }
      if (profileData?.bio) {
        setBio(profileData.bio);
      }

      // Load settings data (private info)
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
          loadProfileData(),
          fetchContributionData(),
        ]);
      } catch (error: any) {
        console.error('Error loading profile screen data:', error);
        // AuthContext handles authentication errors automatically
      }
    };

    if (user) {
      loadData();
    }
  }, [user?.id]);

  // Add page visibility detection to refresh data when tab becomes visible
  useEffect(() => {
    if (Platform.OS === 'web' && user) {
      const handleVisibilityChange = async () => {
        if (document.visibilityState === 'visible') {
          console.log('Tab visible - ensuring connection before refreshing');

          // Ensure Supabase client is connected and session is valid
          const connected = await ensureConnection();

          if (connected) {
            console.log('Connection verified - fetching profile data');
            // Now safe to fetch data with refreshed token
            await Promise.all([
              fetchUserPosts(),
              fetchFriendsCount(),
              fetchPendingRequestsCount(),
              loadProfileData(),
              fetchContributionData(),
            ]);
          } else {
            console.log('Connection check failed - skipping data fetch');
          }
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }, [user?.id, fetchUserPosts, fetchFriendsCount, fetchPendingRequestsCount, loadProfileData, fetchContributionData]);

  const handleDeletePost = async (postId: string, imageUrls?: string | string[]) => {
    const confirmed = await showConfirm(
      'Delete Post',
      'Are you sure you want to delete this post?'
    );
    if (!confirmed) return;

    try {
      // Delete images from storage if they exist
      if (imageUrls) {
        const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
        await Promise.all(urls.map(url => deletePostImage(url, user.id)));
      }

      // Delete post from database
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId);

      if (error) {
        throw error;
      }

      // Update local state
      setPosts(prev => prev.filter(post => post.id !== postId));

      toast.showSuccess('Post deleted successfully');
    } catch (error: any) {
      console.error('Error deleting post:', error);
      toast.showError('Failed to delete post: ' + error.message);
    }
  };

  const startEditPost = (post: Post) => {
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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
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
    if (editContent.trim().length === 0 && editImageUrls.length === 0 && newImageUris.length === 0) {
      toast.showError('Post must have content or images');
      return;
    }

    if (!user) return;

    try {
      // Find the original post to compare images
      const originalPost = posts.find(p => p.id === postId);
      if (!originalPost) return;

      const originalImageUrls = originalPost.image_url
        ? (Array.isArray(originalPost.image_url) ? originalPost.image_url : [originalPost.image_url])
        : [];

      // Delete images that were removed
      const imagesToDelete = originalImageUrls.filter(url => !editImageUrls.includes(url));
      if (imagesToDelete.length > 0) {
        await Promise.all(imagesToDelete.map(url => deletePostImage(url, user.id)));
      }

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
        .eq('id', postId);

      if (error) {
        throw error;
      }

      // Update local state
      setPosts(prev => prev.map(post =>
        post.id === postId
          ? { ...post, content: editContent.trim(), image_url: imageUrlValue }
          : post
      ));

      setEditingPostId(null);
      setEditContent('');
      setEditImageUrls([]);
      setNewImageUris([]);
    } catch (error: any) {
      console.error('Error updating post:', error);
      toast.showError('Failed to update post: ' + error.message);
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

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header with back button */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back to Feed</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          
          {/* PROFILE HERO CARD */}
          <View className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-4">
            <View className="items-center mb-4">
              <Avatar avatarUrl={avatarUrl} displayName={displayName} size="xl" className="mb-3" />
              <Text className="text-2xl font-bold text-slate-100 mb-1">{displayName}</Text>
              {showEmail && <Text className="text-slate-400 text-sm mb-1">{email}</Text>}
              <Text className="text-slate-500 text-xs">Joined {joinedDate}</Text>
            </View>

            {/* Bio */}
            {bio ? (
              <Text className="text-slate-300 text-center text-sm max-w-md mx-auto mb-4 leading-5">
                {bio}
              </Text>
            ) : (
              <Text className="text-slate-500 text-center text-xs italic mb-4">
                No bio yet
              </Text>
            )}

            {/* Quick Stats - Inline */}
            <View className="flex-row justify-center items-center mb-4 py-3 border-t border-b border-slate-700">
              <View className="items-center mx-6">
                <Text className="text-xl font-bold text-teal-400">{posts.length}</Text>
                <Text className="text-slate-400 text-xs">Posts</Text>
              </View>
              <Pressable onPress={onNavigateToFriends} className="mx-6">
                {({ pressed, hovered }) => (
                  <View className="items-center">
                    <Text className="text-xl font-bold text-teal-400">
                      {friendsCount}
                      <Text className="text-slate-500 text-sm">/{MAX_FRIENDS}</Text>
                    </Text>
                    <Text
                      className="text-xs"
                      style={{
                        color: pressed || hovered ? '#5eead4' : '#94a3b8',
                        textDecorationLine: pressed || hovered ? 'underline' : 'none',
                      }}
                    >
                      Friends
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>

            {/* Account Settings Button */}
            <TouchableOpacity
              onPress={onNavigateToSettings}
              className="bg-teal-600 py-2.5 px-4 rounded items-center"
            >
              <Text className="text-white text-sm font-semibold">Account Settings</Text>
            </TouchableOpacity>
          </View>

          {/* RESPONSIVE LAYOUT: Activity Card + Action Cards */}
          <View className={isMobile ? "gap-4 mb-4" : "flex-row gap-4 mb-4"}>
            {/* ACTIVITY CARD - Collapsible */}
            <View className="flex-1 bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
              <TouchableOpacity
                onPress={() => setShowActivity(!showActivity)}
                className="flex-row items-center justify-between p-4 border-b border-slate-700"
              >
                <Text className="text-slate-100 text-base font-semibold">Activity History</Text>
                <Text className="text-teal-400 text-lg">{showActivity ? '▼' : '▶'}</Text>
              </TouchableOpacity>

              {showActivity && (
                <View className="p-4">
                  <PostingHistoryChart data={contributionData} />
                </View>
              )}
            </View>

            {/* ACTION CARDS - Stacked */}
            <View className="flex-1 gap-4">
              {/* Friend Requests Card */}
              <TouchableOpacity
                onPress={onNavigateToFriendRequests}
                className="bg-slate-800 border border-slate-700 rounded-lg p-4"
                style={{ opacity: pendingRequestsCount > 0 ? 1 : 0.7 }}
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-slate-200 text-sm font-semibold">Friend Requests</Text>
                  {pendingRequestsCount > 0 && (
                    <View className="bg-teal-600 rounded-full w-6 h-6 items-center justify-center">
                      <Text className="text-white text-xs font-bold">{pendingRequestsCount}</Text>
                    </View>
                  )}
                </View>
                <Text className="text-slate-500 text-xs">
                  {pendingRequestsCount > 0
                    ? `${pendingRequestsCount} pending ${pendingRequestsCount === 1 ? 'request' : 'requests'}`
                    : 'No pending requests'}
                </Text>
              </TouchableOpacity>

              {/* Invites Card */}
              <TouchableOpacity
                onPress={onNavigateToInvites}
                className="bg-slate-800 border border-slate-700 rounded-lg p-4"
              >
                <Text className="text-slate-200 text-sm font-semibold mb-2">Invite Codes</Text>
                <Text className="text-slate-500 text-xs">Manage invitations</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* POSTS SECTION - Collapsible */}
          <View className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
            <TouchableOpacity
              onPress={() => setShowPosts(!showPosts)}
              className="flex-row items-center justify-between p-4 border-b border-slate-700"
            >
              <View className="flex-row items-center">
                <Text className="text-slate-100 text-base font-semibold mr-2">Recent Posts</Text>
                <Text className="text-slate-500 text-sm">({posts.length})</Text>
              </View>
              <Text className="text-teal-400 text-lg">{showPosts ? '▼' : '▶'}</Text>
            </TouchableOpacity>

            {showPosts && (
              <View className="p-4">
                {loading ? (
                  <View className="py-8">
                    <Text className="text-slate-400 text-center text-sm">
                      Loading posts...
                    </Text>
                  </View>
                ) : posts.length > 0 ? (
                  posts.map((post, index) => (
                    <View
                      key={post.id}
                      className={`pb-6 ${index < posts.length - 1 ? 'mb-6 border-b border-slate-700' : ''}`}
                    >
                      {/* Post header */}
                      <View className="flex-row items-center justify-between mb-3">
                        <View className="flex-row items-center">
                          <Avatar avatarUrl={avatarUrl} displayName={displayName} size="xs" className="mr-2" />
                          <View>
                            <Text className="text-slate-100 font-semibold text-sm">{displayName}</Text>
                            <Text className="text-slate-400 text-xs">{formatTimestamp(post.created_at)}</Text>
                          </View>
                        </View>

                        {/* Edit/Delete buttons */}
                        {editingPostId !== post.id && (
                          <View className="flex-row gap-2">
                            <TouchableOpacity
                              onPress={() => startEditPost(post)}
                              className="border border-slate-600 px-2 py-1 rounded"
                            >
                              <Text className="text-slate-200 text-xs">Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeletePost(post.id, post.image_url)}
                              className="border border-red-600 px-2 py-1 rounded"
                            >
                              <Text className="text-red-400 text-xs">Delete</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>

                      {/* Post content - editable or display */}
                      {editingPostId === post.id ? (
                        <View>
                          <TextInput
                            className="border border-slate-600 bg-slate-900 px-3 py-2 text-sm min-h-[100px] mb-3 text-slate-200 rounded"
                            value={editContent}
                            onChangeText={setEditContent}
                            multiline
                            textAlignVertical="top"
                            placeholder="Post content..."
                            placeholderTextColor="#94a3b8"
                          />

                          {/* Existing images (editable) */}
                          {editImageUrls.length > 0 && (
                            <View className="mb-3">
                              <Text className="text-slate-400 text-xs mb-2">Current Images:</Text>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={Platform.OS === 'web'}
                                className="mb-2"
                                contentContainerStyle={{ gap: 8 }}
                                style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
                              >
                                {editImageUrls.map((url, index) => (
                                  <View
                                    key={`existing-${index}`}
                                    className="relative bg-slate-950 rounded"
                                    style={{ width: 200 }}
                                  >
                                    <LazyImage
                                      source={{ uri: url }}
                                      style={{ width: 200, height: 150, borderRadius: 4 }}
                                      resizeMode="contain"
                                    />
                                    <TouchableOpacity
                                      onPress={() => removeExistingImage(index)}
                                      className="absolute top-2 right-2 bg-red-600 w-6 h-6 items-center justify-center rounded-full"
                                    >
                                      <Text className="text-white text-xs font-bold">✕</Text>
                                    </TouchableOpacity>
                                  </View>
                                ))}
                              </ScrollView>
                            </View>
                          )}

                          {/* New images (pending upload) */}
                          {newImageUris.length > 0 && (
                            <View className="mb-3">
                              <Text className="text-slate-400 text-xs mb-2">New Images to Upload:</Text>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={Platform.OS === 'web'}
                                className="mb-2"
                                contentContainerStyle={{ gap: 8 }}
                                style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
                              >
                                {newImageUris.map((uri, index) => (
                                  <View
                                    key={`new-${index}`}
                                    className="relative bg-slate-950 rounded"
                                    style={{ width: 200 }}
                                  >
                                    <LazyImage
                                      source={{ uri }}
                                      style={{ width: 200, height: 150, borderRadius: 4 }}
                                      resizeMode="contain"
                                    />
                                    <TouchableOpacity
                                      onPress={() => removeNewImage(index)}
                                      className="absolute top-2 right-2 bg-red-600 w-6 h-6 items-center justify-center rounded-full"
                                    >
                                      <Text className="text-white text-xs font-bold">✕</Text>
                                    </TouchableOpacity>
                                  </View>
                                ))}
                              </ScrollView>
                            </View>
                          )}

                          {/* Add images button */}
                          <TouchableOpacity
                            onPress={pickImageForEdit}
                            className="border border-slate-600 px-3 py-2 mb-3 rounded"
                            disabled={editImageUrls.length + newImageUris.length >= MAX_IMAGES}
                          >
                            <Text className={`text-xs ${
                              editImageUrls.length + newImageUris.length >= MAX_IMAGES
                                ? 'text-slate-500'
                                : 'text-slate-200'
                            }`}>
                              📷 Add Images ({editImageUrls.length + newImageUris.length}/{MAX_IMAGES})
                            </Text>
                          </TouchableOpacity>

                          {/* Save/Cancel buttons */}
                          <View className="flex-row gap-2 mb-3">
                            <TouchableOpacity
                              onPress={cancelEdit}
                              className="flex-1 border border-slate-600 px-3 py-2 rounded"
                            >
                              <Text className="text-slate-200 text-sm text-center">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleSaveEdit(post.id)}
                              className="flex-1 bg-teal-600 px-3 py-2 rounded"
                            >
                              <Text className="text-white text-sm font-semibold text-center">Save</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : (
                        <View className="mb-3">
                          <PostContent content={post.content} />
                        </View>
                      )}

                      {/* Post images - only show when not editing */}
                      {!editingPostId && post.image_url && <ImageGallery imageUrls={post.image_url} />}

                      {/* Post reactions - only show when not editing */}
                      {editingPostId !== post.id && (
                        <PostReactions
                          postId={post.id}
                          reactions={postReactions[post.id] || []}
                          onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                          onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                        />
                      )}
                    </View>
                  ))
                ) : (
                  <View className="py-8">
                    <Text className="text-slate-400 text-center text-sm">
                      No posts yet. Share your first thought!
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
