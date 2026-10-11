import React, { useState } from 'react';
import { View, Text } from 'react-native';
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
    <View className="mt-2">
      <View className="flex-row flex-wrap items-center gap-2">
        {reactions.map((reaction) => (
          <View key={reaction.emoji} className="relative">
            <Pressable
              accessibilityLabel={reaction.emoji + ", " + reaction.count + " reactions"}
              accessibilityState={{ selected: reaction.userHasReacted }}
              onPress={() => handleEmojiPress(reaction.emoji)}
              onLongPress={() => handleLongPress(reaction)}
              // @ts-ignore - web-only hover events
              onMouseEnter={() => setHoveredReaction(reaction.emoji)}
              onMouseLeave={() => setHoveredReaction(null)}
              className={`flex-row items-center px-4 py-2.5 rounded-full transition-all duration-gentle ${reaction.userHasReacted
                ? 'bg-pond-accent-light border border-pond-accent-subtle'
                : 'bg-pond-surface-muted border border-pond-border hover:bg-pond-sand-light'
                }`}
            >
              <Text className="text-xl mr-1.5">{reaction.emoji}</Text>
              <Text
                className={`text-sm font-medium ${reaction.userHasReacted ? 'text-pond-accent' : 'text-pond-subtext'
                  }`}
              >
                {reaction.count}
              </Text>
            </Pressable>
            <Pressable accessibilityLabel={'View people who reacted with ' + reaction.emoji}
              onPress={() => handleLongPress(reaction)} className="self-center px-2 py-2">
              <Text className="text-xs text-pond-subtext underline">People</Text>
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
          className="w-11 h-11 items-center justify-center rounded-full bg-pond-surface-muted border border-pond-border hover:bg-pond-sand-light transition-colors duration-gentle"
        >
          <Text className="text-xl text-pond-subtext">+</Text>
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
