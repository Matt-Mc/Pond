import React, { useState, useEffect } from 'react';
import { View, Text, Platform, Pressable } from 'react-native';
import Avatar from './Avatar';
import ScalePressable from './ScalePressable';
import { Comment } from '../types/database';
import { getComments, addComment, deleteComment } from '../lib/comments';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import { Pressable as GluestackPressable } from '../../components/ui/pressable';

interface CommentSectionProps {
    postId: string;
    postOwnerId: string;
    onNavigateToProfile?: (userId: string) => void;
}

const VISIBLE_COMMENTS_COUNT = 3;

export default function CommentSection({ postId, postOwnerId, onNavigateToProfile }: CommentSectionProps) {
    const { user } = useAuth();
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [showAllComments, setShowAllComments] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [userProfile, setUserProfile] = useState<{ display_name: string; avatar_url?: string } | null>(null);

    // Load comments and user profile on mount
    useEffect(() => {
        loadComments();
        if (user) {
            loadUserProfile();
        }
    }, [postId, user?.id]);

    const loadUserProfile = async () => {
        if (!user) return;

        const { data } = await supabase
            .from('profiles')
            .select('display_name, avatar_url')
            .eq('id', user.id)
            .single();

        if (data) {
            setUserProfile({
                display_name: data.display_name || 'Anonymous',
                avatar_url: data.avatar_url || undefined,
            });
        }
    };

    const loadComments = async () => {
        const loadedComments = await getComments(postId);
        // Sort by created_at ascending (oldest first)
        setComments(loadedComments.sort((a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        ));
    };

    const handleSubmitComment = async () => {
        if (!user || !newComment.trim() || isSubmitting) return;

        setIsSubmitting(true);
        try {
            const displayName = userProfile?.display_name || 'Anonymous';
            const avatarUrl = userProfile?.avatar_url;

            const comment = await addComment(
                postId,
                user.id,
                displayName,
                avatarUrl,
                newComment
            );

            if (comment) {
                setComments(prev => [...prev, comment]);
                setNewComment('');
                // Auto-expand if we just added a comment that's beyond the visible limit
                if (comments.length >= VISIBLE_COMMENTS_COUNT) {
                    setShowAllComments(true);
                }
            }
        } catch (error) {
            console.error('Error adding comment:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        const success = await deleteComment(postId, commentId);
        if (success) {
            setComments(prev => prev.filter(c => c.id !== commentId));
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
            return `${diffMins}m`;
        } else if (diffHours < 24) {
            return `${diffHours}h`;
        } else if (diffDays < 7) {
            return `${diffDays}d`;
        } else {
            return date.toLocaleDateString();
        }
    };

    const visibleComments = showAllComments
        ? comments
        : comments.slice(-VISIBLE_COMMENTS_COUNT);

    const hiddenCount = comments.length - VISIBLE_COMMENTS_COUNT;

    return (
        <View className="mt-3 pt-3 border-t border-pond-sand/50">
            {/* Comments List */}
            {comments.length > 0 && (
                <View className="mb-3">
                    {/* Show all comments button */}
                    {!showAllComments && hiddenCount > 0 && (
                        <GluestackPressable
                            onPress={() => setShowAllComments(true)}
                            className="mb-2"
                        >
                            <Text className="text-pond-accent text-sm font-medium">
                                View all {comments.length} comments
                            </Text>
                        </GluestackPressable>
                    )}

                    {/* Comment items */}
                    {visibleComments.map((comment) => (
                        <View key={comment.id} className="flex-row mb-2">
                            <Pressable
                                onPress={() => onNavigateToProfile?.(comment.user_id)}
                                style={({ hovered }: any) => [
                                    {
                                        flexDirection: 'row',
                                        alignItems: 'flex-start',
                                        flex: 1,
                                        borderRadius: 8,
                                        padding: 4,
                                        marginLeft: -4,
                                        marginTop: -4,
                                        transition: 'all 0.15s ease',
                                    },
                                    hovered && Platform.OS === 'web' && {
                                        backgroundColor: 'rgba(58, 107, 88, 0.08)',
                                        transform: [{ scale: 1.02 }],
                                    },
                                ]}
                            >
                                <Avatar
                                    avatarUrl={comment.user_avatar_url}
                                    displayName={comment.user_display_name}
                                    size="sm"
                                    className="mr-2"
                                />
                                <View className="flex-1">
                                    <View className="flex-row items-center flex-wrap">
                                        <Text
                                            className="text-pond-text font-semibold text-sm mr-2"
                                            style={Platform.OS === 'web' ? { cursor: 'pointer' } as any : undefined}
                                        >
                                            {comment.user_display_name}
                                        </Text>
                                        <Text className="text-pond-subtext text-xs">
                                            {formatTimestamp(comment.created_at)}
                                        </Text>
                                    </View>
                                    <Text className="text-pond-text text-sm mt-0.5">
                                        {comment.content}
                                    </Text>
                                </View>
                            </Pressable>
                            {/* Delete button for own comments */}
                            {user && (user.id === comment.user_id || user.id === postOwnerId) && (
                                <GluestackPressable
                                    onPress={() => handleDeleteComment(comment.id)}
                                    className="ml-2 mt-1"
                                >
                                    <Text className="text-red-400 text-xs">×</Text>
                                </GluestackPressable>
                            )}
                        </View>
                    ))}

                    {/* Collapse button when expanded */}
                    {showAllComments && hiddenCount > 0 && (
                        <GluestackPressable
                            onPress={() => setShowAllComments(false)}
                            className="mt-1"
                        >
                            <Text className="text-pond-subtext text-sm">
                                Show less
                            </Text>
                        </GluestackPressable>
                    )}
                </View>
            )}

            {/* Add Comment Input */}
            {user && (
                <View className="flex-row items-center">
                    <Avatar
                        avatarUrl={userProfile?.avatar_url}
                        displayName={userProfile?.display_name || 'You'}
                        size="sm"
                        className="mr-2"
                    />
                    <View className="flex-1 flex-row items-center">
                        <Input
                            variant="rounded"
                            size="sm"
                            className="flex-1 bg-pond-page border-pond-sand/50 px-3 py-2"
                        >
                            <InputField
                                value={newComment}
                                onChangeText={setNewComment}
                                placeholder="Add a comment..."
                                placeholderTextColor="#8B9A8E"
                                className="text-pond-text text-sm"
                                multiline={false}
                                onSubmitEditing={handleSubmitComment}
                                returnKeyType="send"
                            />
                        </Input>
                        {newComment.trim().length > 0 && (
                            <Button
                                onPress={handleSubmitComment}
                                disabled={isSubmitting}
                                size="sm"
                                variant="link"
                                action="primary"
                                className="ml-2"
                            >
                                <ButtonText className={`text-sm font-semibold ${isSubmitting ? 'opacity-50' : ''}`}>
                                    Post
                                </ButtonText>
                            </Button>
                        )}
                    </View>
                </View>
            )}
        </View>
    );
}
