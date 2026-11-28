import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emojisByCategory } from 'rn-emoji-keyboard';

export interface ReactionPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
  selected: string[];
}

const categoryNames = {
  smileys_emotion: 'Smileys & emotion', people_body: 'People & body', animals_nature: 'Animals & nature',
  food_drink: 'Food & drink', travel_places: 'Travel & places', activities: 'Activities',
  objects: 'Objects', symbols: 'Symbols', flags: 'Flags', recently_used: 'Recently used', search: 'Search results',
};
const allEmoji = emojisByCategory.flatMap(category => category.data);
const recentKey = 'pond.emoji.recents.v1';
const toneKey = 'pond.emoji.tone.v1';
export const tones = ['', '🏻', '🏼', '🏽', '🏾', '🏿'];
export const toneNames = ['Default', 'Light', 'Medium light', 'Medium', 'Medium dark', 'Dark'];

const baseEmoji = (emoji: string) => emoji.replace(/[\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/\ufe0f/g, '');
const byEmoji = new Map(allEmoji.map(item => [baseEmoji(item.emoji), item]));
const quickPicks = ['❤️', '😂', '👍', '🎉', '🥰', '🐸'].map(emoji => byEmoji.get(baseEmoji(emoji))!);

function applyTone(item: typeof allEmoji[number], tone: string) {
  if (!tone || !item.toneEnabled) return item;
  const emoji = item.emoji.replace(/\p{Emoji_Modifier_Base}\ufe0f?/gu, base => base.replace(/\ufe0f/g, '') + tone);
  return { ...item, emoji };
}

function parseRecent(raw: string | null): string[] {
  try {
    const values: unknown = JSON.parse(raw || '[]');
    return Array.isArray(values) ? [...new Set<string>(values.filter(value =>
      typeof value === 'string' && byEmoji.has(baseEmoji(value))))].slice(0, 30) : [];
  } catch { return []; }
}

export function useReactionPicker(onSelect: ReactionPickerProps['onSelect']) {
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [tone, setTone] = useState('');
  const term = search.trim().toLowerCase();

  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([recentKey, toneKey]).then(([[, savedRecent], [, savedTone]]) => {
      if (!active) return;
      setRecent(parseRecent(savedRecent));
      if (savedTone && tones.includes(savedTone)) setTone(savedTone);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const sections = useMemo(() => {
    if (term) {
      const matches = allEmoji.filter(item => item.emoji === term ||
        item.name.toLowerCase().includes(term) || item.keywords?.some(word => word.toLowerCase().includes(term)));
      return [{ title: 'Search results', data: matches.map(item => applyTone(item, tone)) }];
    }
    const recentItems = recent.map(emoji => ({ ...byEmoji.get(baseEmoji(emoji))!, emoji }));
    return [
      ...(recent.length ? [{ title: 'Recently used', data: recentItems }] : []),
      { title: 'Quick picks', data: quickPicks.map(item => applyTone(item, tone)) },
      ...emojisByCategory.map(category => ({
        title: categoryNames[category.title], data: category.data.map(item => applyTone(item, tone)),
      })),
    ];
  }, [term, recent, tone]);

  const choose = (emoji: string) => {
    const next = [emoji, ...recent.filter(value => value !== emoji)].slice(0, 30);
    void AsyncStorage.setItem(recentKey, JSON.stringify(next)).catch(() => {});
    onSelect(emoji);
  };
  const changeTone = (value: string) => {
    setTone(value);
    void AsyncStorage.setItem(toneKey, value).catch(() => {});
  };
  return { search, setSearch, term, sections, tone, changeTone, choose };
}
