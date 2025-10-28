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
              className={`flex-row items-center px-3 py-1.5 rounded-full ${
                reaction.userHasReacted
                  ? 'bg-blue-500/20 border border-blue-500'
                  : 'bg-slate-700 border border-slate-600'
              }`}
            >
              <Text className="text-base">{reaction.emoji}</Text>
              <Text
                className={`ml-1.5 text-sm font-medium ${
                  reaction.userHasReacted ? 'text-blue-400' : 'text-slate-300'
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
          className="w-8 h-8 items-center justify-center rounded-full bg-slate-700 border border-slate-600"
        >
          <Text className="text-lg">+</Text>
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
          className="flex-1 bg-black/50 items-center justify-center"
        >
          <View className="bg-slate-800 rounded-2xl p-4 m-4 border border-slate-700">
            <Text className="text-white text-lg font-semibold mb-3">
              Choose a reaction
            </Text>
            <View className="flex-row flex-wrap gap-3">
              {AVAILABLE_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  onPress={() => handlePickerEmojiPress(emoji)}
                  className="w-12 h-12 items-center justify-center rounded-full bg-slate-700"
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
