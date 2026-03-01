import React, { useState, useEffect } from 'react';
import { View, Text, Platform, Pressable } from 'react-native';
import Avatar from './Avatar';
import { Comment } from '../types/database';
import { getComments, addComment, deleteComment } from '../lib/comments';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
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
        <View className="mt-4 pt-4 border-t border-pond-border-light">
            {/* Comments List */}
            {comments.length > 0 && (
                <View className="mb-3">
                    {/* Show all comments button */}
                    {!showAllComments && hiddenCount > 0 && (
                        <GluestackPressable
                            onPress={() => setShowAllComments(true)}
                            className="mb-3 self-start rounded-full border border-pond-accent-subtle bg-pond-accent-light px-3 py-1.5"
                        >
                            <Text className="text-pond-accent text-xs font-semibold">
                                View all {comments.length} comments
                            </Text>
                        </GluestackPressable>
                    )}

                    {/* Comment items */}
                    {visibleComments.map((comment) => {
                        const isOwnComment = user?.id === comment.user_id;
                        const canDeleteComment = !!user && (user.id === comment.user_id || user.id === postOwnerId);

                        return (
                            <View key={comment.id} className="mb-3 flex-row items-start">
                                <Pressable
                                    onPress={() => onNavigateToProfile?.(comment.user_id)}
                                    style={({ hovered }: any) => [
                                        {
                                            flex: 1,
                                            borderRadius: 16,
                                        },
                                        hovered && Platform.OS === 'web' && {
                                            opacity: 0.96,
                                            transform: [{ translateY: -1 }],
                                        },
                                    ]}
                                >
                                    <View
                                        className={`flex-row rounded-2xl border px-3 py-3 shadow-soft-xs ${
                                            isOwnComment
                                                ? 'border-pond-accent-subtle bg-pond-accent-light/80'
                                                : 'border-pond-border bg-pond-surface'
                                        }`}
                                    >
                                        <Avatar
                                            avatarUrl={comment.user_avatar_url}
                                            displayName={comment.user_display_name}
                                            size="sm"
                                            className="mr-3 mt-0.5"
                                        />
                                        <View className="flex-1">
                                            <View className="mb-2 flex-row items-start justify-between gap-2">
                                                <View className="flex-1 flex-row items-center flex-wrap">
                                                    <Text
                                                        className="mr-2 text-sm font-semibold text-pond-text"
                                                        style={Platform.OS === 'web' ? { cursor: 'pointer' } as any : undefined}
                                                    >
                                                        {comment.user_display_name}
                                                    </Text>
                                                    {isOwnComment && (
                                                        <View className="mr-2 rounded-full border border-pond-accent-subtle bg-white/85 px-2 py-0.5">
                                                            <Text className="text-2xs font-semibold uppercase tracking-wide text-pond-accent">
                                                                You
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>
                                                <View className="rounded-full border border-pond-sand-light bg-pond-page px-2 py-1">
                                                    <Text className="text-2xs font-medium text-pond-subtext">
                                                        {formatTimestamp(comment.created_at)}
                                                    </Text>
                                                </View>
                                            </View>
                                            <View className="rounded-xl border border-pond-sand-light bg-pond-page/90 px-3 py-2.5">
                                                <Text className="text-sm leading-6 text-pond-text">
                                                    {comment.content}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                </Pressable>
                                {/* Delete button for own comments */}
                                {canDeleteComment && (
                                    <GluestackPressable
                                        onPress={() => handleDeleteComment(comment.id)}
                                        className="ml-2 mt-2 h-7 w-7 items-center justify-center rounded-full border border-pond-warm-subtle bg-pond-warm-light"
                                    >
                                        <Text className="text-xs font-bold text-pond-warm">×</Text>
                                    </GluestackPressable>
                                )}
                            </View>
                        );
                    })}

                    {/* Collapse button when expanded */}
                    {showAllComments && hiddenCount > 0 && (
                        <GluestackPressable
                            onPress={() => setShowAllComments(false)}
                            className="mt-1 self-start rounded-full border border-pond-sand bg-pond-page px-3 py-1.5"
                        >
                            <Text className="text-pond-subtext text-xs font-semibold">
                                Show less
                            </Text>
                        </GluestackPressable>
                    )}
                </View>
            )}

            {/* Add Comment Input */}
            {user && (
                <View className="flex-row items-center rounded-2xl border border-pond-border bg-pond-surface px-2 py-2 shadow-soft-xs">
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
                            className="flex-1 border-0 bg-pond-page-soft px-3 py-2"
                        >
                            <InputField
                                value={newComment}
                                onChangeText={setNewComment}
                                placeholder="Add a comment..."
                                placeholderTextColor="#8A9BAC"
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
                                variant="solid"
                                action="primary"
                                className="ml-2 rounded-full px-4"
                            >
                                <ButtonText className={`text-sm font-semibold text-white ${isSubmitting ? 'opacity-50' : ''}`}>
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
