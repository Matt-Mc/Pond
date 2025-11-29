import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { ReactionGroup } from '../types/database';
import ReactionUsersModal from './ReactionUsersModal';
import ReactionTooltip from './ReactionTooltip';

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
            <TouchableOpacity
              onPress={() => handleEmojiPress(reaction.emoji)}
              onLongPress={() => handleLongPress(reaction)}
              // @ts-ignore - web-only hover events
              onMouseEnter={() => setHoveredReaction(reaction.emoji)}
              onMouseLeave={() => setHoveredReaction(null)}
              className={`flex-row items-center px-4 py-2 rounded-full transition-colors ${reaction.userHasReacted
                ? 'bg-pond-accent/10 border border-pond-accent/30'
                : 'bg-pond-sand/30 border border-pond-sand/50 hover:bg-pond-sand/50'
                }`}
            >
              <Text className="text-xl">{reaction.emoji}</Text>
              <Text
                className={`ml-2 text-base font-medium ${reaction.userHasReacted ? 'text-pond-accent' : 'text-pond-subtext'
                  }`}
              >
                {reaction.count}
              </Text>
            </TouchableOpacity>
            {hoveredReaction === reaction.emoji && reaction.recentUserNames && (
              <ReactionTooltip
                userNames={reaction.recentUserNames}
                totalCount={reaction.count}
              />
            )}
          </View>
        ))}

        <TouchableOpacity
          onPress={() => setShowEmojiPicker(true)}
          className="w-10 h-10 items-center justify-center rounded-full bg-pond-sand/30 border border-pond-sand/50 hover:bg-pond-sand/50"
        >
          <Text className="text-xl text-pond-subtext">+</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showEmojiPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEmojiPicker(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowEmojiPicker(false)}
          className="flex-1 bg-black/20 backdrop-blur-sm items-center justify-center"
        >
          <View className="bg-pond-surface rounded-3xl p-6 m-4 border border-pond-sand shadow-xl max-w-sm w-full">
            <Text className="text-pond-text text-xl font-serif font-semibold mb-4 text-center">
              React to this post
            </Text>
            <View className="flex-row flex-wrap gap-4 justify-center">
              {AVAILABLE_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  onPress={() => handlePickerEmojiPress(emoji)}
                  className="w-12 h-12 items-center justify-center rounded-full bg-pond-sand/30 hover:bg-pond-sand/50"
                >
                  <Text className="text-2xl">{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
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
