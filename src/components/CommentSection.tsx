import { usePondTheme } from '../lib/theme/PondThemeContext';
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Platform, Pressable } from 'react-native';
import Avatar from './Avatar';
import { useMiniProfile } from './MiniProfile';
import { Comment, PostCommentPreview } from '../types/database';
import { getComments, addComment, deleteComment } from '../lib/comments';
import { useAuth } from '../lib/AuthContext';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import { Pressable as GluestackPressable } from '../../components/ui/pressable';

interface CommentSectionProps {
    postId: string;
    postOwnerId: string;
    initialPreview?: PostCommentPreview;
}

const VISIBLE_COMMENTS_COUNT = 3;

export default function CommentSection({ postId, postOwnerId, initialPreview }: CommentSectionProps) {
    const openProfile = useMiniProfile();
    const { palette } = usePondTheme();
    const { user, profile } = useAuth();
    const [comments, setComments] = useState<Comment[]>(initialPreview?.comments || []);
    const [totalCount, setTotalCount] = useState(initialPreview?.totalCount || 0);
    const [newComment, setNewComment] = useState('');
    const [showAllComments, setShowAllComments] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingFullComments, setIsLoadingFullComments] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const submitting = useRef(false);
    const loadingFull = useRef(false);
    const [hasLoadedFullComments, setHasLoadedFullComments] = useState(
        (initialPreview?.comments?.length || 0) >= (initialPreview?.totalCount || 0)
    );

    useEffect(() => {
        setComments(initialPreview?.comments || []);
        setTotalCount(initialPreview?.totalCount || 0);
        setShowAllComments(false);
        setHasLoadedFullComments((initialPreview?.comments?.length || 0) >= (initialPreview?.totalCount || 0));
    }, [initialPreview, postId]);

    const loadComments = async () => {
        const loadedComments = await getComments(postId);
        // Sort by created_at ascending (oldest first)
        const sortedComments = loadedComments.sort((a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        setComments(sortedComments);
        setTotalCount(sortedComments.length);
        setHasLoadedFullComments(true);
    };

    const handleSubmitComment = async () => {
        if (!user || !newComment.trim() || submitting.current || loadingFull.current) return;

        submitting.current = true;
        setErrorMessage('');
        setIsSubmitting(true);
        try {
            const displayName = profile?.display_name || user.user_metadata?.display_name || 'Anonymous';
            const avatarUrl = profile?.avatar_url || undefined;

            const comment = await addComment(
                postId,
                user.id,
                displayName,
                avatarUrl,
                newComment
            );

            if (comment) {
                setComments(prev => [...prev, comment]);
                setTotalCount(prev => prev + 1);
                setNewComment('');
                // A preview is not the full thread. Keep "View all" available.
                if (hasLoadedFullComments && comments.length >= VISIBLE_COMMENTS_COUNT) {
                    setShowAllComments(true);
                }
            } else {
                setErrorMessage('Your comment could not be posted. Your text is still here; please try again.');
            }
        } catch (error) {
            console.error('Error adding comment:', error);
            setErrorMessage('Your comment could not be posted. Your text is still here; please try again.');
        } finally {
            submitting.current = false;
            setIsSubmitting(false);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        if (loadingFull.current) return;
        setErrorMessage('');
        const success = await deleteComment(postId, commentId);
        if (success) {
            setComments(prev => prev.filter(c => c.id !== commentId));
            setTotalCount(prev => Math.max(prev - 1, 0));
        } else {
            setErrorMessage('The comment could not be deleted. Please try again.');
        }
    };

    const handleShowAllComments = async () => {
        if (loadingFull.current || submitting.current) return;
        loadingFull.current = true;
        setErrorMessage('');
        try {
            if (!hasLoadedFullComments) {
                setIsLoadingFullComments(true);
                await loadComments();
            }
            setShowAllComments(true);
        } catch {
            setErrorMessage('Comments couldn’t be loaded. Select View all to retry.');
        } finally {
            loadingFull.current = false;
            setIsLoadingFullComments(false);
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

    const hiddenCount = Math.max(totalCount - VISIBLE_COMMENTS_COUNT, 0);

    return (
        <View className="mt-4 pt-4 border-t border-pond-border-light">
            {!!errorMessage && <Text accessibilityRole="alert" className="text-pond-text mb-3">{errorMessage}</Text>}
            {/* Comments List */}
            {totalCount > 0 && (
                <View className="mb-3">
                    {/* Show all comments button */}
                    {!showAllComments && (hiddenCount > 0 || totalCount > comments.length) && (
                        <GluestackPressable
                            onPress={() => { void handleShowAllComments(); }}
                            disabled={isLoadingFullComments || isSubmitting}
                            className="mb-3 self-start rounded-full border border-pond-accent-subtle bg-pond-accent-light px-3 py-1.5"
                        >
                            <Text className="text-pond-accent text-xs font-semibold">
                                View all {totalCount} comments
                            </Text>
                        </GluestackPressable>
                    )}

                    {isLoadingFullComments && (
                        <Text className="mb-3 text-xs font-medium text-pond-subtext">
                            Loading comments...
                        </Text>
                    )}

                    {/* Comment items */}
                    {visibleComments.map((comment) => {
                        const isOwnComment = user?.id === comment.user_id;
                        const canDeleteComment = !!user && (user.id === comment.user_id || user.id === postOwnerId);

                        return (
                            <View key={comment.id} className="mb-3 flex-row items-start">
                                <Pressable
                                    accessibilityRole="button" accessibilityHint={`Open ${comment.user_display_name}’s mini profile`}
                                    onPress={event => openProfile(comment.user_id, { display_name: comment.user_display_name, avatar_url: comment.user_avatar_url }, event)}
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
                                                        <View className="mr-2 rounded-full border border-pond-accent-subtle bg-pond-surface px-2 py-0.5">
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
                        avatarUrl={profile?.avatar_url}
                        displayName={profile?.display_name || user.user_metadata?.display_name || 'You'}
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
                                placeholderTextColor={palette.subtext}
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
