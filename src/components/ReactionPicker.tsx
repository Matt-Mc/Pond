import React from 'react';
import EmojiPicker, { emojisByCategory } from 'rn-emoji-keyboard';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export interface ReactionPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
  selected: string[];
}

export default function ReactionPicker({ open, onClose, onSelect, selected }: ReactionPickerProps) {
  const { palette: p } = usePondTheme();
  return <EmojiPicker open={open} onClose={onClose} onEmojiSelected={item => onSelect(item.emoji)}
    enableRecentlyUsed enableSearchBar expandable={false} defaultHeight={420}
    selectedEmojis={emojisByCategory.flatMap(category => category.data)
      .filter(item => selected.some(emoji => emoji.replace(/[\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/\ufe0f/g, '') === item.emoji.replace(/\ufe0f/g, ''))).map(item => item.name)}
    theme={{
      backdrop: p.overlay + 'B3', knob: p.border, container: p.surface, header: p.text,
      skinTonesContainer: p.surfaceMuted,
      category: { icon: p.subtext, iconActive: p.accent, container: p.surface, containerActive: p.accentLight },
      search: { background: p.surfaceMuted, text: p.text, placeholder: p.subtext, icon: p.subtext },
      customButton: { icon: p.subtext, iconPressed: p.text, background: p.surfaceMuted, backgroundPressed: p.accentLight },
      emoji: { selected: p.accentLight },
    }} />;
}
