import React, { useState } from 'react';
import { View, Text, Platform } from 'react-native';
import Avatar from './Avatar';
import { useMiniProfile } from './MiniProfile';
import PostContent from './PostContent';
import ImageGallery from './ImageGallery';
import PostReactions from './PostReactions';
import CommentSection from './CommentSection';
import EventCard from './EventCard';
import ProfilePinButton from './ProfilePinButton';
import PublishedAudience from './PublishedAudience';
import { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import ScalePressable from './ScalePressable';
import { showConfirm } from '../lib/alerts';
import { Button, ButtonText } from '../../components/ui/button';
import { Pressable } from '../../components/ui/pressable';

interface PostCardProps {
    post: PostWithProfile;
    currentUserId?: string;
    reactions: ReactionGroup[];
    commentPreview?: PostCommentPreview;
    onAddReaction: (emoji: string) => void;
    onRemoveReaction: (emoji: string) => void;
    onEdit?: (post: PostWithProfile) => void;
    onDelete?: (postId: string, imageUrls?: string | string[]) => void;
    onPinChange?: (postId: string, pinned: boolean) => void;
}

export default function PostCard({
    post,
    currentUserId,
    reactions,
    commentPreview,
    onAddReaction,
    onRemoveReaction,
    onEdit,
    onDelete,
    onPinChange,
}: PostCardProps) {
    const displayName = post.profiles?.display_name || 'Anonymous';
    const openProfile = useMiniProfile();
    const avatarUrl = post.profiles?.avatar_url;
    const isOwner = currentUserId === post.user_id;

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

    const handleDelete = async () => {
        if (onDelete) {
            onDelete(post.id, post.image_url);
        }
    };

    return (
        <View className="group bg-pond-surface rounded-3xl p-5 sm:p-6 mb-6 shadow-soft border border-pond-border-light hover:shadow-soft-md transition-shadow duration-gentle">
            {/* Header */}
            <View className="flex-row flex-wrap gap-2 items-center justify-between mb-4">
                <Pressable
                    accessibilityRole="button" accessibilityLabel={`Open ${displayName}’s mini profile`}
                    onPress={event => openProfile(post.user_id, post.profiles, event)}
                    className="flex-row items-center"
                >
                    <Avatar
                        avatarUrl={avatarUrl}
                        displayName={displayName}
                        size="md"
                        className="mr-3 ring-1 ring-pond-sand-subtle"
                    />
                    <View>
                        <Text className="text-pond-text font-heading font-semibold text-base">
                            {displayName}
                        </Text>
                        <Text className="text-pond-subtext text-xs font-body">
                            {formatTimestamp(post.created_at)}
                        </Text>
                    </View>
                </Pressable>

                {/* Actions (Edit/Delete) */}
                {isOwner && (
                    <View className={`flex-row gap-2 items-center flex-wrap`}>
                        {onPinChange && <ProfilePinButton post={post} onChange={onPinChange} />}
                        {onEdit && (
                            <Button
                                onPress={() => onEdit(post)}
                                size="xs"
                                variant="outline"
                                className="rounded-full px-3 py-1.5 bg-pond-surface-muted hover:bg-pond-sand-light"
                            >
                                <ButtonText className="text-xs font-medium text-pond-subtext">Edit</ButtonText>
                            </Button>
                        )}
                        {onDelete && (
                            <Button
                                onPress={handleDelete}
                                size="xs"
                                variant="outline"
                                className="rounded-full px-3 py-1.5 bg-pond-surface-muted hover:bg-pond-warm-light"
                            >
                                <ButtonText className="text-xs font-medium text-pond-danger">Delete</ButtonText>
                            </Button>
                        )}
                    </View>
                )}
            </View>

            {/* Content */}
            {post.recipient_ids && <PublishedAudience key={post.id} recipients={post.recipient_ids} />}
            {post.event_title && <EventCard post={post} currentUserId={currentUserId} />}
            {!!post.content && <View className="mb-4">
                <PostContent content={post.content} />
            </View>}

            {/* Images */}
            {post.image_url && (
                <View className="mb-4 rounded-2xl overflow-hidden">
                    <ImageGallery imageUrls={post.image_url} />
                </View>
            )}

            {/* Footer / Reactions */}
            <View className="pt-2">
                <PostReactions
                    postId={post.id}
                    reactions={reactions}
                    onAddReaction={onAddReaction}
                    onRemoveReaction={onRemoveReaction}
                />

                {/* Comments */}
                <CommentSection
                    postId={post.id}
                    postOwnerId={post.user_id}
                    initialPreview={commentPreview}
                />
            </View>
        </View>
    );
}
