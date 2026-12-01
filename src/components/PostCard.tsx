import React, { useCallback, useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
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
    const photos = (Array.isArray(post.image_url) ? post.image_url : [post.image_url])
        .filter((url): url is string => !!url?.trim());
    const singlePhoto = photos.length === 1 ? photos[0] : undefined;
    const [measured, setMeasured] = useState<{ photo: string; ratio: number }>();
    const rememberRatio = useCallback((ratio: number) => {
        if (singlePhoto) setMeasured({ photo: singlePhoto, ratio });
    }, [singlePhoto]);
    const { height } = useWindowDimensions();
    const ratio = measured && measured.photo === singlePhoto ? measured.ratio : 4 / 3;
    // Keep ordinary portraits intact. Very tall screenshots and panoramas open in full in the viewer.
    const feedRatio = Math.max(0.6, Math.min(3, ratio));
    const photoWidth = Math.max(320, feedRatio * Math.min(720, Math.max(440, height * 0.74)));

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
        <View className="w-full self-center bg-pond-surface rounded-3xl mb-5 shadow-soft border border-pond-border-light"
            style={singlePhoto ? { maxWidth: photoWidth } : undefined}>
            {/* Header */}
            <View className="flex-row flex-wrap gap-2 items-center justify-between px-4 sm:px-5 py-3">
                <Pressable
                    accessibilityRole="button" accessibilityLabel={`Open ${displayName}’s mini profile`}
                    onPress={event => openProfile(post.user_id, post.profiles, event)}
                    className="flex-row items-center"
                >
                    <Avatar
                        avatarUrl={avatarUrl}
                        displayName={displayName}
                        size="sm"
                        className="mr-3"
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
                                className="rounded-full px-3 py-1.5 bg-pond-surface-muted data-[hover=true]:bg-pond-accent-light"
                            >
                                <ButtonText className="text-xs font-medium text-pond-subtext data-[hover=true]:text-pond-subtext data-[active=true]:text-pond-subtext">Edit</ButtonText>
                            </Button>
                        )}
                        {onDelete && (
                            <Button
                                onPress={handleDelete}
                                size="xs"
                                variant="outline"
                                className="rounded-full px-3 py-1.5 border-pond-danger bg-pond-danger-light data-[hover=true]:border-pond-danger data-[hover=true]:bg-pond-danger-light data-[active=true]:border-pond-danger data-[active=true]:bg-pond-danger-light"
                            >
                                <ButtonText className="text-xs font-medium text-pond-danger data-[hover=true]:text-pond-danger data-[active=true]:text-pond-danger">Delete</ButtonText>
                            </Button>
                        )}
                    </View>
                )}
            </View>

            {/* Content */}
            {(post.recipient_ids || post.event_title || !!post.content) && (
                <View className="px-4 sm:px-5 pb-3">
                    {post.recipient_ids && <PublishedAudience key={post.id} recipients={post.recipient_ids} />}
                    {post.event_title && <EventCard post={post} currentUserId={currentUserId} />}
                    {!!post.content && <PostContent content={post.content} />}
                </View>
            )}

            {/* Images */}
            {photos.length > 0 && (
                <ImageGallery imageUrls={photos} aspectRatio={feedRatio} onSinglePhotoRatio={rememberRatio} />
            )}

            {/* Footer / Reactions */}
            <View className="px-4 sm:px-5 pt-2 pb-4">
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
