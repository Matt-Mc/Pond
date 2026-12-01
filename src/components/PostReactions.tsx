import React, { useState } from 'react';
import { View, Text, Platform } from 'react-native';
import ReactionPicker from './ReactionPicker';
import { ReactionGroup } from '../types/database';
import ReactionUsersModal from './ReactionUsersModal';
import ReactionTooltip from './ReactionTooltip';
import { Pressable } from '@/components/ui/pressable';

interface PostReactionsProps {
  postId: string;
  reactions: ReactionGroup[];
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
}

export default function PostReactions({
  postId,
  reactions,
  onAddReaction,
  onRemoveReaction,
}: PostReactionsProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedReaction, setSelectedReaction] = useState<ReactionGroup | null>(null);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [hoveredReaction, setHoveredReaction] = useState<string | null>(null);

  const handleEmojiPress = (emoji: string) => {
    const reaction = reactions.find((r) => r.emoji === emoji);
    if (reaction?.userHasReacted) {
      onRemoveReaction(emoji);
    } else {
      onAddReaction(emoji);
    }
  };

  const handlePickerEmojiPress = (emoji: string) => {
    setShowEmojiPicker(false);
    handleEmojiPress(emoji);
  };

  const handleLongPress = (reaction: ReactionGroup) => {
    setSelectedReaction(reaction);
    setShowUsersModal(true);
  };

  return (
    <View>
      <View className="flex-row flex-wrap items-center gap-1.5">
        {reactions.map((reaction) => (
          <View key={reaction.emoji} className={`relative flex-row items-center rounded-full border ${reaction.userHasReacted
            ? 'bg-pond-accent-light border-pond-accent' : 'bg-pond-surface border-pond-border-light'}`}>
            <Pressable
              accessibilityLabel={reaction.emoji + ", " + reaction.count + " reactions"}
              accessibilityState={{ selected: reaction.userHasReacted }}
              onPress={() => handleEmojiPress(reaction.emoji)}
              onLongPress={() => handleLongPress(reaction)}
              // @ts-ignore - web-only hover events
              onMouseEnter={() => setHoveredReaction(reaction.emoji)}
              onMouseLeave={() => setHoveredReaction(null)}
              className="w-11 h-11 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle"
            >
              <Text className="text-xl">{reaction.emoji}</Text>
            </Pressable>
            <View className="w-px h-4 bg-pond-border" />
            <Pressable accessibilityLabel={'View people who reacted with ' + reaction.emoji}
              {...(Platform.OS === 'web' ? { title: 'See who reacted' } : {})}
              onPress={() => handleLongPress(reaction)} className="min-w-[44px] h-11 px-2 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle">
              <Text className={`text-sm font-semibold text-pond-text-soft ${reaction.userHasReacted ? 'underline' : ''}`}>{reaction.count}</Text>
            </Pressable>
            {hoveredReaction === reaction.emoji && reaction.recentUserNames && (
              <ReactionTooltip
                userNames={reaction.recentUserNames}
                totalCount={reaction.count}
              />
            )}
          </View>
        ))}

        <Pressable
          onPress={() => setShowEmojiPicker(true)}
          accessibilityLabel="Add a reaction"
          className="h-11 min-w-[44px] px-3 flex-row gap-1.5 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle"
        >
          <Text className="text-xl text-pond-subtext">+</Text>
          {!reactions.length && <Text className="text-sm font-medium text-pond-text-soft">React</Text>}
        </Pressable>
      </View>

      <ReactionPicker open={showEmojiPicker} onClose={() => setShowEmojiPicker(false)}
        onSelect={handlePickerEmojiPress}
        selected={reactions.filter(reaction => reaction.userHasReacted).map(reaction => reaction.emoji)} />

      <ReactionUsersModal
        visible={showUsersModal}
        onClose={() => setShowUsersModal(false)}
        emoji={selectedReaction?.emoji || ''}
        postId={postId}
        count={reactions.find(reaction => reaction.emoji === selectedReaction?.emoji)?.count || 0}
      />
    </View>
  );
}
