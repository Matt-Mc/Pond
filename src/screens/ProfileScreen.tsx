import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Pressable, Platform, TextInput, useWindowDimensions } from 'react-native';
import Avatar from '../components/Avatar';
import LazyImage from '../components/LazyImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../lib/AuthContext';
import LoadingFrog from '../components/LoadingFrog';
import { supabase, ensureConnection } from '../lib/supabase';
import { Post, ReactionGroup } from '../types/database';
import { deletePostImage, uploadPostImage } from '../lib/storage';
import ImageGallery from '../components/ImageGallery';
import { showConfirm } from '../lib/alerts';
import { useToast } from '../lib/ToastContext';
import PostReactions from '../components/PostReactions';
import PostContent from '../components/PostContent';
import PostCard from '../components/PostCard';
import { getPostReactions, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { getFriendsCount } from '../lib/friendships';
import PostingHistoryChart from '../components/PostingHistoryChart';
import { getContributionData } from '../lib/postingHistory';
import { ContributionDay } from '../types/database';
import { ScreenProps } from '../navigation/types';

export default function ProfileScreen({ navigation }: ScreenProps<'Profile'>) {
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
  const [activeTab, setActiveTab] = useState<'posts' | 'activity' | 'network'>('posts');

  const MAX_IMAGES = 5;
  const MAX_FRIENDS = 100;

  const onNavigateToFriendRequests = () => navigation.navigate('FriendRequests');
  const onNavigateToInvites = () => navigation.navigate('Invites');
  const onNavigateToFriends = () => navigation.navigate('Friends');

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
    if (!user) return;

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
          ? { ...post, content: editContent.trim(), image_url: imageUrlValue as any }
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

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button and settings */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4 flex-row justify-between items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Settings')} className="p-2">
          <Text className="text-2xl">⚙️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">

          {/* PROFILE HERO */}
          <View className="items-center mb-8">
            <Avatar avatarUrl={avatarUrl} displayName={displayName} size="xl" className="mb-4 shadow-soft" />
            <Text className="text-3xl font-heading font-bold text-pond-text mb-1">{displayName}</Text>
            {showEmail && <Text className="text-pond-subtext text-sm mb-2">{email}</Text>}

            {bio ? (
              <Text className="text-pond-text text-center text-base max-w-md mx-auto mb-4 leading-6 font-body">
                {bio}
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
                        color: pressed || hovered ? '#3A6B58' : '#5D6D7E',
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
                ) : posts.length > 0 ? (
                  posts.map((post) => (
                    <View key={post.id} className="mb-6">
                      <PostCard
                        post={{
                          ...post,
                          profiles: {
                            id: user?.id || '',
                            display_name: displayName,
                            avatar_url: avatarUrl || undefined,
                            created_at: '',
                            updated_at: ''
                          }
                        }}
                        currentUserId={user?.id}
                        reactions={postReactions[post.id] || []}
                        onAddReaction={(emoji) => handleAddReaction(post.id, emoji)}
                        onRemoveReaction={(emoji) => handleRemoveReaction(post.id, emoji)}
                        onNavigateToProfile={() => { }}
                        onEdit={startEditPost}
                        onDelete={handleDeletePost}
                      />

                      {/* Edit Mode Overlay */}
                      {editingPostId === post.id && (
                        <View className="bg-pond-surface border border-pond-accent rounded-xl p-4 mt-2 mb-4 shadow-soft">
                          <Text className="text-pond-text font-bold mb-2">Editing Post</Text>
                          <TextInput
                            className="border border-pond-sand bg-pond-page px-3 py-2 text-sm min-h-[100px] mb-3 text-pond-text rounded-xl"
                            value={editContent}
                            onChangeText={setEditContent}
                            multiline
                            textAlignVertical="top"
                            placeholder="Post content..."
                            placeholderTextColor="#8B9D96"
                          />

                          {/* Image editing UI would go here - simplified for brevity */}
                          <View className="flex-row gap-2 mt-2">
                            <TouchableOpacity
                              onPress={cancelEdit}
                              className="flex-1 border border-pond-sand px-3 py-2 rounded-full"
                            >
                              <Text className="text-pond-text text-sm text-center">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleSaveEdit(post.id)}
                              className="flex-1 bg-pond-accent px-3 py-2 rounded-full"
                              style={{ backgroundColor: '#3A6B58' }}
                            >
                              <Text className="text-white text-sm font-semibold text-center">Save Changes</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  ))
                ) : (
                  <View className="py-12 bg-pond-surface rounded-3xl border border-pond-sand/30 items-center p-8">
                    <Text className="text-4xl mb-4">📝</Text>
                    <LoadingFrog message="No posts yet." showQuote={true} />
                    <Text className="text-pond-subtext text-center">
                      Share your thoughts with the pond! Your posts will appear here.
                    </Text>
                  </View>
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
                    <View className="bg-pond-accent px-3 py-1 rounded-full">
                      <Text className="text-white font-bold">{pendingRequestsCount} Pending</Text>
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
      </ScrollView>
    </Container>
  );
}
