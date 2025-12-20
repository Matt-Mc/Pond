import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { ReactionGroup } from '../types/database';
import ReactionUsersModal from './ReactionUsersModal';
import ReactionTooltip from './ReactionTooltip';
import { Modal, ModalBackdrop, ModalContent, ModalHeader, ModalBody } from '@/components/ui/modal';
import { Pressable } from '@/components/ui/pressable';

interface PostReactionsProps {
  postId: string;
  reactions: ReactionGroup[];
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
}

const AVAILABLE_EMOJIS = ['❤️', '👍', '😂', '😮', '😢', '🔥', '🎉', '👏', '👀', '💯', '🙏', '✨', '💀', '🤔', '😍', '🤣'];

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

      <Modal isOpen={showEmojiPicker} onClose={() => setShowEmojiPicker(false)} size="sm">
        <ModalBackdrop />
        <ModalContent className="bg-pond-surface border-pond-border-light rounded-3xl max-w-sm">
          <ModalHeader className="border-b border-pond-sand-subtle pb-4">
            <Text className="text-pond-text text-lg font-heading font-semibold text-center flex-1">
              React to this post
            </Text>
          </ModalHeader>
          <ModalBody className="py-6">
            <View className="flex-row flex-wrap gap-3 justify-center px-2">
              {AVAILABLE_EMOJIS.map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => handlePickerEmojiPress(emoji)}
                  className="w-14 h-14 items-center justify-center rounded-2xl bg-pond-surface-muted hover:bg-pond-accent-light transition-all duration-gentle active:scale-95"
                >
                  <Text className="text-3xl">{emoji}</Text>
                </Pressable>
              ))}
            </View>
          </ModalBody>
        </ModalContent>
      </Modal>

      <ReactionUsersModal
        visible={showUsersModal}
        onClose={() => setShowUsersModal(false)}
        emoji={selectedReaction?.emoji || ''}
        userIds={selectedReaction?.users || []}
      />
    </View>
  );
}
