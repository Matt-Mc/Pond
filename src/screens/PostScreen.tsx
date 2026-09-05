import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { getPostReactions, getPostReactionSummaries, addReaction, removeReaction, optimisticallyAddReaction, optimisticallyRemoveReaction } from '../lib/reactions';
import { useAuth } from '../lib/AuthContext';
import PostCard from '../components/PostCard';
import LoadingFrog from '../components/LoadingFrog';
import { ScreenProps } from '../navigation/types';
import { getPostCommentsBatch } from '../lib/comments';

export default function PostScreen({ route, navigation }: ScreenProps<'Post'>) {
    const { postId } = route.params;
    const { user } = useAuth();
    const [post, setPost] = useState<PostWithProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reactions, setReactions] = useState<ReactionGroup[]>([]);
    const [commentPreview, setCommentPreview] = useState<PostCommentPreview | undefined>(undefined);

    const fetchPost = useCallback(async () => {
        if (!user?.id || !postId) return;

        try {
            setLoading(true);
            setError(null);

            // Fetch post with profile
            const { data: postData, error: postError } = await supabase
                .from('posts')
                .select('*')
                .eq('id', postId)
                .single();

            if (postError) throw postError;
            if (!postData) throw new Error('Post not found');

            // Fetch author profile
            const { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', postData.user_id)
                .single();

            if (profileError) {
                console.error('Error fetching profile:', profileError);
                // Continue, just won't have profile data yet
            }

            const postWithProfile: PostWithProfile = {
                ...postData,
                profiles: profileData || null
            };

            setPost(postWithProfile);

            const [reactionMap, commentMap] = await Promise.all([
                getPostReactionSummaries([postId]),
                getPostCommentsBatch([postId]),
            ]);
            setReactions(reactionMap[postId] || []);
            setCommentPreview(commentMap[postId]);

        } catch (err: any) {
            console.error('Error fetching post:', err);
            setError(err.message || 'Failed to load post');
        } finally {
            setLoading(false);
        }
    }, [postId, user?.id]);

    useEffect(() => {
        fetchPost();
    }, [fetchPost]);

    const handleAddReaction = async (emoji: string) => {
        if (!user || !post) return;

        const userName = user.user_metadata?.display_name || 'You';

        // Optimistic update
        setReactions(prev => optimisticallyAddReaction(prev, emoji, user.id, userName));

        const success = await addReaction(post.id, user.id, emoji);
        if (!success) {
            // Revert
            const actualReactions = await getPostReactions(post.id, user.id);
            setReactions(actualReactions);
        }
    };

    const handleRemoveReaction = async (emoji: string) => {
        if (!user || !post) return;

        // Optimistic update
        setReactions(prev => optimisticallyRemoveReaction(prev, emoji, user.id));

        const success = await removeReaction(post.id, user.id, emoji);
        if (!success) {
            // Revert
            const actualReactions = await getPostReactions(post.id, user.id);
            setReactions(actualReactions);
        }
    };

    const Container = PondScreen;

    return (
        <Container variant="content" className="flex-1 bg-pond-page">
            {/* Header */}
            <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4 flex-row items-center">
                <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} className="flex-row items-center min-h-[44px]">
                    <Text className="text-pond-accent text-lg mr-2">←</Text>
                    <Text className="text-pond-accent text-base">Back</Text>
                </TouchableOpacity>
                <View className="flex-1 items-center mr-16">
                    <Text className="text-pond-text font-heading font-bold text-lg">Post</Text>
                </View>
            </View>

            {loading ? (
                <View className="flex-1 justify-center items-center">
                    <LoadingFrog size={40} showQuote={true} />
                </View>
            ) : error ? (
                <View className="flex-1 justify-center items-center p-6">
                    <Text className="text-xl mb-4">😕</Text>
                    <Text className="text-pond-text text-lg font-medium text-center mb-2">{error}</Text>
                    <Text className="text-pond-subtext text-center mb-6">
                        The post might have been deleted or is currently unavailable.
                    </Text>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        className="bg-pond-action px-6 py-3 rounded-full"
                    >
                        <Text className="text-white font-bold">Go Back</Text>
                    </TouchableOpacity>
                </View>
            ) : post ? (
                <PondScrollView className="flex-1 p-4">
                    <PostCard
                        post={post}
                        currentUserId={user?.id}
                        reactions={reactions}
                        commentPreview={commentPreview}
                        onAddReaction={handleAddReaction}
                        onRemoveReaction={handleRemoveReaction}
                        onNavigateToProfile={(userId) => navigation.navigate('UserProfile', { userId })}
                    />
                </PondScrollView>
            ) : null}
        </Container>
    );
}
