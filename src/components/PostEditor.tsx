import React, { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import MarkdownToolbar from './MarkdownToolbar';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { PostEditorProps } from './PostEditor.types';

// Native keeps the same Markdown storage format and an always-available toolbar.
export default function PostEditor({ value, onChange, disabled, focusRequest }: PostEditorProps) {
  const { palette } = usePondTheme();
  const input = useRef<TextInput>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  useEffect(() => { if (focusRequest) input.current?.focus(); }, [focusRequest]);
  return <View>
    <MarkdownToolbar disabled={disabled} onInsertMarkdown={(before, after = '') => {
      if (disabled) return;
      const { start, end } = selection;
      const lineStart = after ? start : value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      onChange(value.slice(0, lineStart) + before + value.slice(lineStart, end) + after + value.slice(end));
      input.current?.focus();
      setTimeout(() => input.current?.setNativeProps({ selection: { start: start + before.length, end: end + before.length } }), 0);
    }} />
    <TextInput ref={input} accessibilityLabel="Your post" multiline editable={!disabled} value={value} onChangeText={onChange}
      onSelectionChange={event => setSelection(event.nativeEvent.selection)}
      placeholder="A small moment. A passing thought. Something worth sharing…" placeholderTextColor={palette.subtext}
      style={{ minHeight: 170, padding: 20, color: palette.text, fontSize: 17, lineHeight: 28, textAlignVertical: 'top' }} />
  </View>;
}
