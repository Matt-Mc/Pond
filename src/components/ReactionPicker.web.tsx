import React, { useEffect, useRef } from 'react';
import { Modal, ModalBackdrop, ModalContent } from '@/components/ui/modal';
import { tones, toneNames, useReactionPicker, type ReactionPickerProps } from '../lib/useReactionPicker';

function PickerContents({ onClose, onSelect, selected }: Omit<ReactionPickerProps, 'open'>) {
  const { search, setSearch, term, sections, tone, changeTone, choose } = useReactionPicker(onSelect);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo(0, 0); }, [term]);
  const firstResult = sections[0]?.data[0];

  return <div className="pond-emoji-picker">
    <div className="pond-emoji-heading">
      <h2>Choose a reaction</h2>
      <button type="button" className="pond-emoji-close" onClick={onClose} aria-label="Close emoji picker">×</button>
    </div>
    <div className="pond-emoji-tools">
      <div className="pond-emoji-search">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="10" cy="10" r="6.5" /><path d="m15 15 5 5" />
        </svg>
        <input ref={input} autoFocus={window.matchMedia('(pointer: fine)').matches}
          aria-label="Search emoji" placeholder="Search emoji" value={search}
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !firstResult) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              list.current?.querySelector('button')?.focus();
            } else if (event.key === 'Enter' && term) {
              event.preventDefault();
              choose(firstResult.emoji);
            }
          }} />
        {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); input.current?.focus(); }}>×</button>}
      </div>
      <label className="pond-emoji-tone" title="Skin tone">
        <span aria-hidden="true">✋{tone} <span>⌄</span></span>
        <select aria-label="Emoji skin tone" value={tone} onChange={event => changeTone(event.target.value)}>
          {tones.map((value, index) => <option key={value} value={value}>{toneNames[index]} ✋{value}</option>)}
        </select>
      </label>
    </div>
    <div ref={list} className="pond-emoji-list" role="group" aria-label="Emoji choices"
      onKeyDown={event => {
        if (!['Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
        const button = event.target as HTMLButtonElement;
        const index = buttons.indexOf(button);
        if (index < 0) return;
        const columns = getComputedStyle(button.parentElement!).gridTemplateColumns.split(' ').length;
        const positions: Record<string, number> = {
          Home: 0, End: buttons.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1,
          ArrowUp: index - columns, ArrowDown: index + columns,
        };
        event.preventDefault();
        buttons[Math.max(0, Math.min(buttons.length - 1, positions[event.key]))].focus();
      }}>
      {sections.map(({ title, data }, sectionIndex) => <section key={title} aria-label={title}>
        <h3>{title}</h3>
        <div className="pond-emoji-grid">
          {data.map(({ emoji, name }, index) => <button key={emoji} type="button" title={name} aria-label={name}
            tabIndex={sectionIndex === 0 && index === 0 ? 0 : -1}
            aria-pressed={selected.includes(emoji)} onClick={() => choose(emoji)}>{emoji}</button>)}
        </div>
        {!data.length && <p role="status">No emoji found. Try another search.</p>}
      </section>)}
    </div>
  </div>;
}

export default function ReactionPicker({ open, ...props }: ReactionPickerProps) {
  return <Modal isOpen={open} onClose={props.onClose} size="sm">
    <ModalBackdrop />
    <ModalContent accessibilityLabel="Choose a reaction" style={{ padding: 16 }}>
      {open && <PickerContents {...props} />}
    </ModalContent>
  </Modal>;
}
