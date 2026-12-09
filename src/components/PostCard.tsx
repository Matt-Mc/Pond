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
import { Button, ButtonText, Pressable } from './ui';

function formatAgo(iso: string) {
  const d = new Date(iso), mins = Math.floor((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 7 ? `${days}d ago` : d.toLocaleDateString();
}

export default function PostCard({
  post, currentUserId, reactions, commentPreview, onAddReaction, onRemoveReaction, onEdit, onDelete, onPinChange,
}: {
  post: PostWithProfile; currentUserId?: string; reactions: ReactionGroup[]; commentPreview?: PostCommentPreview;
  onAddReaction: (emoji: string) => void; onRemoveReaction: (emoji: string) => void;
  onEdit?: (post: PostWithProfile) => void; onDelete?: (postId: string, imageUrls?: string | string[]) => void;
  onPinChange?: (postId: string, pinned: boolean) => void;
}) {
  const displayName = post.profiles?.display_name || 'Anonymous';
  const openProfile = useMiniProfile();
  const isOwner = currentUserId === post.user_id;
  const photos = (Array.isArray(post.image_url) ? post.image_url : [post.image_url]).filter((u): u is string => !!u?.trim());
  const singlePhoto = photos.length === 1 ? photos[0] : undefined;
  const [measured, setMeasured] = useState<{ photo: string; ratio: number }>();
  const rememberRatio = useCallback((ratio: number) => { if (singlePhoto) setMeasured({ photo: singlePhoto, ratio }); }, [singlePhoto]);
  const { height } = useWindowDimensions();
  const ratio = measured && measured.photo === singlePhoto ? measured.ratio : 4 / 3;
  const feedRatio = Math.max(0.6, Math.min(3, ratio));
  const photoWidth = Math.max(320, feedRatio * Math.min(720, Math.max(440, height * 0.74)));

  return (
    <View className="w-full self-center bg-pond-surface rounded-3xl mb-5 shadow-soft border border-pond-border-light" style={singlePhoto ? { maxWidth: photoWidth } : undefined}>
      <View className="flex-row flex-wrap gap-2 items-center justify-between px-4 sm:px-5 py-3">
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${displayName}’s mini profile`} onPress={e => openProfile(post.user_id, post.profiles, e)} className="flex-row items-center">
          <Avatar avatarUrl={post.profiles?.avatar_url} displayName={displayName} size="sm" className="mr-3" />
          <View>
            <Text className="text-pond-text font-heading font-semibold text-base">{displayName}</Text>
            <Text className="text-pond-subtext text-xs font-body">{formatAgo(post.created_at)}</Text>
          </View>
        </Pressable>
        {isOwner && (
          <View className="flex-row gap-2 items-center flex-wrap">
            {onPinChange && <ProfilePinButton post={post} onChange={onPinChange} />}
            {onEdit && (
              <Button onPress={() => onEdit(post)} size="xs" variant="outline" className="rounded-full px-3 py-1.5 bg-pond-surface-muted">
                <ButtonText className="text-xs font-medium text-pond-subtext">Edit</ButtonText>
              </Button>
            )}
            {onDelete && (
              <Button onPress={() => onDelete(post.id, post.image_url)} size="xs" variant="outline" className="rounded-full px-3 py-1.5 border-pond-danger bg-pond-danger-light">
                <ButtonText className="text-xs font-medium text-pond-danger">Delete</ButtonText>
              </Button>
            )}
          </View>
        )}
      </View>

      {(post.recipient_ids || post.event_title || !!post.content) && (
        <View className="px-4 sm:px-5 pb-3">
          {post.recipient_ids && <PublishedAudience key={post.id} recipients={post.recipient_ids} />}
          {post.event_title && <EventCard post={post} currentUserId={currentUserId} />}
          {!!post.content && <PostContent content={post.content} />}
        </View>
      )}
      {photos.length > 0 && <ImageGallery imageUrls={photos} aspectRatio={feedRatio} onSinglePhotoRatio={rememberRatio} />}
      <View className="px-4 sm:px-5 pt-2 pb-4">
        <PostReactions postId={post.id} reactions={reactions} onAddReaction={onAddReaction} onRemoveReaction={onRemoveReaction} />
        <CommentSection postId={post.id} postOwnerId={post.user_id} initialPreview={commentPreview} />
      </View>
    </View>
  );
}