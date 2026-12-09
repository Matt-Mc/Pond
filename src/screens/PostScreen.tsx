import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import PostCard from '../components/PostCard';
import LoadingFrog from '../components/LoadingFrog';
import { supabase } from '../lib/supabase';
import { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { createReactionHandlers, getPostReactionSummaries } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import { ScreenProps } from '../navigation/types';
import { getPostCommentsBatch } from '../lib/comments';

export default function PostScreen({ route, navigation }: ScreenProps<'Post'>) {
  const { postId } = route.params;
  const { user } = useAuth();
  const [post, setPost] = useState<PostWithProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reactionMap, setReactionMap] = useState<Record<string, ReactionGroup[]>>({});
  const [commentPreview, setCommentPreview] = useState<PostCommentPreview | undefined>(undefined);
  const reactionHandlers = createReactionHandlers(user, setReactionMap);

  const fetchPost = useCallback(async () => {
    if (!user?.id || !postId) return;
    setLoading(true); setError(null);
    try {
      const { data: postData, error: pe } = await supabase.from('posts').select('*').eq('id', postId).single();
      if (pe) throw pe;
      if (!postData) throw new Error('Post not found');
      const [{ data: profile }, rMap, cMap] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', postData.user_id).single(),
        getPostReactionSummaries([postId]),
        getPostCommentsBatch([postId]),
      ]);
      setPost({ ...postData, profiles: profile || null });
      setReactionMap(rMap);
      setCommentPreview(cMap[postId]);
    } catch (e: any) {
      console.error('Error fetching post:', e);
      setError(e.message || 'Failed to load post');
    } finally { setLoading(false); }
  }, [postId, user?.id]);

  useEffect(() => { void fetchPost(); }, [fetchPost]);

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4 flex-row items-center">
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Back</Text>
        </TouchableOpacity>
        <View className="flex-1 items-center mr-16"><Text className="text-pond-on-header font-heading font-bold text-lg">Post</Text></View>
      </View>
      {loading ? (
        <View className="flex-1 justify-center items-center"><LoadingFrog size={40} showQuote /></View>
      ) : error ? (
        <View className="flex-1 justify-center items-center p-6">
          <Text className="text-xl mb-4">😕</Text>
          <Text className="text-pond-text text-lg font-medium text-center mb-2">{error}</Text>
          <Text className="text-pond-subtext text-center mb-6">The post might have been deleted or is currently unavailable.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} className="bg-pond-action px-6 py-3 rounded-full"><Text className="text-white font-bold">Go Back</Text></TouchableOpacity>
        </View>
      ) : post ? (
        <PondScrollView className="flex-1 p-4">
          <PostCard
            post={post} currentUserId={user?.id}
            reactions={reactionMap[post.id] || []} commentPreview={commentPreview}
            onAddReaction={e => reactionHandlers.onAdd(post.id, e)} onRemoveReaction={e => reactionHandlers.onRemove(post.id, e)}
          />
        </PondScrollView>
      ) : null}
    </PondScreen>
  );
}
