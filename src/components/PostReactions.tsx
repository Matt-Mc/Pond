import React, { useState } from 'react';
import { View, Text } from 'react-native';
import EmojiPicker, { type EmojiType } from 'rn-emoji-keyboard';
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
          className="w-10 h-10 items-center justify-center rounded-full bg-pond-surface-muted border border-pond-border hover:bg-pond-sand-light transition-colors duration-gentle"
        >
          <Text className="text-xl text-pond-subtext">+</Text>
        </Pressable>
      </View>

      <EmojiPicker
        open={showEmojiPicker}
        onClose={() => setShowEmojiPicker(false)}
        onEmojiSelected={(emoji: EmojiType) => handlePickerEmojiPress(emoji.emoji)}
        enableRecentlyUsed
        enableSearchBar
        expandable={false}
        defaultHeight={420}
        selectedEmojis={
          reactions
            .filter((reaction) => reaction.userHasReacted)
            .map((reaction) => reaction.emoji)
        }
        theme={{
          backdrop: 'rgba(31, 24, 16, 0.45)',
          knob: '#D9C6A6',
          container: '#FFF7E8',
          header: '#3B3124',
          skinTonesContainer: '#F3E4CB',
          category: {
            icon: '#8D7B67',
            iconActive: '#5B7F4A',
            container: '#FFF7E8',
            containerActive: '#E7F0DA',
          },
          search: {
            background: '#F6EBD9',
            text: '#3B3124',
            placeholder: '#8D7B67',
            icon: '#8D7B67',
          },
          customButton: {
            icon: '#8D7B67',
            iconPressed: '#3B3124',
            background: '#F6EBD9',
            backgroundPressed: '#E7F0DA',
          },
          emoji: {
            selected: '#E7F0DA',
          },
        }}
      />

      <ReactionUsersModal
        visible={showUsersModal}
        onClose={() => setShowUsersModal(false)}
        emoji={selectedReaction?.emoji || ''}
        userIds={selectedReaction?.users || []}
      />
    </View>
  );
}
