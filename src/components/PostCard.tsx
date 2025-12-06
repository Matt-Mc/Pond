import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import Avatar from './Avatar';
import PostContent from './PostContent';
import ImageGallery from './ImageGallery';
import PostReactions from './PostReactions';
import CommentSection from './CommentSection';
import { PostWithProfile, ReactionGroup } from '../types/database';
import ScalePressable from './ScalePressable';
import { showConfirm } from '../lib/alerts';

interface PostCardProps {
    post: PostWithProfile;
    currentUserId?: string;
    reactions: ReactionGroup[];
    onAddReaction: (emoji: string) => void;
    onRemoveReaction: (emoji: string) => void;
    onNavigateToProfile: (userId: string) => void;
    onEdit?: (post: PostWithProfile) => void;
    onDelete?: (postId: string, imageUrls?: string | string[]) => void;
}

export default function PostCard({
    post,
    currentUserId,
    reactions,
    onAddReaction,
    onRemoveReaction,
    onNavigateToProfile,
    onEdit,
    onDelete,
}: PostCardProps) {
    const displayName = post.profiles?.display_name || 'Anonymous';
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
        <View className="bg-pond-surface rounded-3xl p-5 mb-4 shadow-md border border-pond-accent/10">
            {/* Header */}
            <View className="flex-row items-center justify-between mb-4">
                <TouchableOpacity
                    onPress={() => onNavigateToProfile(post.user_id)}
                    className="flex-row items-center"
                >
                    <Avatar
                        avatarUrl={avatarUrl}
                        displayName={displayName}
                        size="md"
                        className="mr-3 ring-2 ring-pond-sand/30"
                    />
                    <View>
                        <Text className="text-pond-text font-serif font-semibold text-base">
                            {displayName}
                        </Text>
                        <Text className="text-pond-subtext text-xs font-sans">
                            {formatTimestamp(post.created_at)}
                        </Text>
                    </View>
                </TouchableOpacity>

                {/* Actions (Edit/Delete) */}
                {isOwner && (
                    <View className="flex-row gap-2">
                        {onEdit && (
                            <ScalePressable
                                onPress={() => onEdit(post)}
                                className="px-3 py-1.5 rounded-full bg-pond-sand/30 hover:bg-pond-sand/50"
                            >
                                <Text className="text-pond-subtext text-xs font-medium">Edit</Text>
                            </ScalePressable>
                        )}
                        {onDelete && (
                            <ScalePressable
                                onPress={handleDelete}
                                className="px-3 py-1.5 rounded-full bg-red-50 hover:bg-red-100 border border-red-100"
                            >
                                <Text className="text-red-400 text-xs font-medium">Delete</Text>
                            </ScalePressable>
                        )}
                    </View>
                )}
            </View>

            {/* Content */}
            <View className="mb-4">
                <PostContent content={post.content} />
            </View>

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
                    onNavigateToProfile={onNavigateToProfile}
                />
            </View>
        </View>
    );
}
