import React, { useState } from 'react';
import { View, Text, Platform } from 'react-native';
import ReactionPicker from './ReactionPicker';
import ReactionUsersModal from './ReactionUsersModal';
import { ReactionGroup } from '../types/database';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { Pressable } from './ui';

function ReactionTooltip({ userNames, totalCount }: { userNames: string[]; totalCount: number }) {
  const { palette } = usePondTheme();
  if (!userNames.length) return null;
  const shown = userNames.slice(0, 5);
  const rest = totalCount - shown.length;
  return (
    <View
      className="absolute bottom-full mb-2 rounded-xl px-4 py-2.5 shadow-soft-md z-50"
      style={{ minWidth: 150, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, elevation: 5 }}
    >
      {shown.map((name, i) => <Text key={i} className="text-sm py-0.5" style={{ color: palette.text }}>{name}</Text>)}
      {rest > 0 && <Text className="text-sm py-0.5" style={{ color: palette.subtext }}>+{rest} more</Text>}
      <View style={{ position: 'absolute', bottom: -6, left: '50%', marginLeft: -6, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: palette.surface }} />
    </View>
  );
}

export default function PostReactions({ postId, reactions, onAddReaction, onRemoveReaction }: {
  postId: string; reactions: ReactionGroup[]; onAddReaction: (emoji: string) => void; onRemoveReaction: (emoji: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState<ReactionGroup | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const toggle = (emoji: string) => {
    const r = reactions.find(x => x.emoji === emoji);
    r?.userHasReacted ? onRemoveReaction(emoji) : onAddReaction(emoji);
  };

  return (
    <View>
      <View className="flex-row flex-wrap items-center gap-1.5">
        {reactions.map(r => (
          <View key={r.emoji} className={`relative flex-row items-center rounded-full border ${r.userHasReacted ? 'bg-pond-accent-light border-pond-accent' : 'bg-pond-surface border-pond-border-light'}`}>
            <Pressable
              accessibilityLabel={`${r.emoji}, ${r.count} reactions`}
              accessibilityState={{ selected: r.userHasReacted }}
              onPress={() => toggle(r.emoji)}
              onLongPress={() => setSelected(r)}
              {...({ onMouseEnter: () => setHovered(r.emoji), onMouseLeave: () => setHovered(null) } as any)}
              className="w-11 h-11 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle"
            >
              <Text className="text-xl">{r.emoji}</Text>
            </Pressable>
            <View className="w-px h-4 bg-pond-border" />
            <Pressable
              accessibilityLabel={`View people who reacted with ${r.emoji}`}
              {...(Platform.OS === 'web' ? { title: 'See who reacted' } : {})}
              onPress={() => setSelected(r)}
              className="min-w-[44px] h-11 px-2 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle"
            >
              <Text className={`text-sm font-semibold text-pond-text-soft ${r.userHasReacted ? 'underline' : ''}`}>{r.count}</Text>
            </Pressable>
            {hovered === r.emoji && r.recentUserNames && <ReactionTooltip userNames={r.recentUserNames} totalCount={r.count} />}
          </View>
        ))}

        <Pressable onPress={() => setPickerOpen(true)} accessibilityLabel="Add a reaction" className="h-11 min-w-[44px] px-3 flex-row gap-1.5 items-center justify-center rounded-full hover:bg-pond-accent-light active:bg-pond-accent-subtle">
          <Text className="text-xl text-pond-subtext">+</Text>
          {!reactions.length && <Text className="text-sm font-medium text-pond-text-soft">React</Text>}
        </Pressable>
      </View>

      <ReactionPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={e => { setPickerOpen(false); toggle(e); }} selected={reactions.filter(r => r.userHasReacted).map(r => r.emoji)} />
      <ReactionUsersModal visible={!!selected} onClose={() => setSelected(null)} emoji={selected?.emoji || ''} postId={postId} count={reactions.find(r => r.emoji === selected?.emoji)?.count || 0} />
    </View>
  );
}
