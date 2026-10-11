import React, { useEffect, useMemo, useRef, useState } from 'react';
import { emojisByCategory } from 'rn-emoji-keyboard';
import { Modal, ModalBackdrop, ModalContent } from '@/components/ui/modal';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import type { ReactionPickerProps } from './ReactionPicker';

const categories = ['Smileys & emotion', 'People & body', 'Animals & nature', 'Food & drink',
  'Travel & places', 'Activities', 'Objects', 'Symbols', 'Flags'];
const icons = ['😊', '👋', '🌿', '🍎', '🚲', '⚽', '💡', '💛', '🏳️'];
const allEmoji = emojisByCategory.flatMap(category => category.data);
const recentKey = 'pond.emoji.recents.v1';
const tones = ['', '🏻', '🏼', '🏽', '🏾', '🏿'];
const toneNames = ['Default', 'Light', 'Medium light', 'Medium', 'Medium dark', 'Dark'];
const baseEmoji = (emoji: string) => emoji.replace(/[\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/\ufe0f/g, '');

export default function ReactionPicker({ open, onClose, onSelect, selected }: ReactionPickerProps) {
  const { palette: p } = usePondTheme();
  const [category, setCategory] = useState(0);
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const [tone, setTone] = useState('');
  const grid = useRef<HTMLDivElement>(null);
  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term && showRecent) return recent.flatMap(emoji => {
      const item = allEmoji.find(item => baseEmoji(item.emoji) === baseEmoji(emoji));
      return item ? [{ ...item, emoji }] : [];
    });
    return term ? allEmoji.filter(item => `${item.emoji} ${item.name} ${item.keywords?.join(' ')}`.toLowerCase().includes(term))
      : emojisByCategory[category].data;
  }, [category, search, showRecent, recent]);
  useEffect(() => {
    if (!open) return;
    setSearch(''); setCategory(0); setShowRecent(false);
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(recentKey) || '[]');
      setRecent(Array.isArray(saved) ? saved.filter((value): value is string => typeof value === 'string').slice(0, 30) : []);
    } catch { setRecent([]); }
  }, [open]);
  useEffect(() => { grid.current?.scrollTo(0, 0); }, [category, search, showRecent]);
  const changeCategory = (next: number) => { setCategory(next); setSearch(''); setShowRecent(false); };
  const choose = (emoji: string) => {
    const next = [emoji, ...recent.filter(value => value !== emoji)].slice(0, 30);
    try { localStorage.setItem(recentKey, JSON.stringify(next)); } catch { /* Reactions still work if storage is unavailable. */ }
    setRecent(next); onSelect(emoji);
  };
  const buttonStyle: React.CSSProperties = { minWidth: 40, minHeight: 44, borderRadius: 12,
    border: `1px solid ${p.border}`, color: p.text, background: p.surfaceMuted, cursor: 'pointer' };
  return <Modal isOpen={open} onClose={onClose} size="md">
    <ModalBackdrop />
    <ModalContent style={{ width: '94%', maxWidth: 480, padding: 16, backgroundColor: p.surface }}>
      <div style={{ color: p.text, minHeight: 0, maxHeight: '85dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong>Choose a reaction</strong>
          <button type="button" style={buttonStyle} onClick={onClose} aria-label="Close emoji picker">Close</button>
        </div>
        <input autoFocus aria-label="Search emoji" placeholder="Search emoji" value={search}
          onChange={event => setSearch(event.target.value)}
          style={{ padding: 12, borderRadius: 12, border: `1px solid ${p.border}`, color: p.text, background: p.surfaceMuted, fontSize: 16 }} />
        <div aria-label="Emoji categories" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          <button type="button" aria-label="Recently used emoji" aria-pressed={showRecent && !search}
            style={buttonStyle} onClick={() => { setShowRecent(true); setSearch(''); }}>◷</button>
          {categories.map((label, index) => <button key={label} type="button" aria-label={label}
            aria-pressed={!search && !showRecent && category === index} title={label} onClick={() => changeCategory(index)}
            style={{ ...buttonStyle, fontSize: 21, background: !search && !showRecent && category === index ? p.accentLight : p.surfaceMuted }}>
            {icons[index]}
          </button>)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" aria-label="Previous emoji category" disabled={!!search || showRecent || category === 0}
            style={{ ...buttonStyle, opacity: search || showRecent || category === 0 ? 0.4 : 1 }} onClick={() => changeCategory(category - 1)}>←</button>
          <span aria-live="polite">{search ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : showRecent ? 'Recently used' : categories[category]}</span>
          <button type="button" aria-label="Next emoji category" disabled={!!search || (!showRecent && category === categories.length - 1)}
            style={{ ...buttonStyle, opacity: search || (!showRecent && category === categories.length - 1) ? 0.4 : 1 }} onClick={() => changeCategory(showRecent ? 0 : category + 1)}>→</button>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Skin tone
          <select aria-label="Emoji skin tone" value={tone} onChange={event => setTone(event.target.value)}
            style={{ ...buttonStyle, padding: 8, flex: 1 }}>
            {tones.map((value, index) => <option key={value} value={value}>{toneNames[index]} {value}</option>)}
          </select>
        </label>
        <div ref={grid} aria-label="Emoji choices" style={{ height: 'min(38vh, 300px)', overflowY: 'auto',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', alignContent: 'start', gap: 4 }}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
            const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (index < 0) return;
            event.preventDefault();
            const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(' ').length;
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : index +
              ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key] || 0);
            buttons[Math.max(0, Math.min(buttons.length - 1, next))]?.focus();
          }}>
          {results.map(item => {
            const emoji = item.toneEnabled && tone && (!showRecent || !!search)
              ? item.emoji.replace(/\p{Emoji_Modifier_Base}\ufe0f?/gu, value => value.replace(/\ufe0f/g, '') + tone) : item.emoji;
            return <button key={item.emoji} type="button" title={item.name} aria-label={item.name}
              aria-pressed={selected.includes(emoji)} onClick={() => choose(emoji)}
              style={{ ...buttonStyle, fontSize: 25, borderColor: selected.includes(emoji) ? p.accent : 'transparent',
                background: selected.includes(emoji) ? p.accentLight : 'transparent' }}>{emoji}</button>;
          })}
          {!results.length && <p style={{ gridColumn: '1 / -1' }}>{showRecent && !search ? 'Your recently chosen emoji will appear here.' : 'No emoji found. Try another search.'}</p>}
        </div>
      </div>
    </ModalContent>
  </Modal>;
}
