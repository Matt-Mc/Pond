import React, { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import MarkdownToolbar from './MarkdownToolbar';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { PostEditorProps } from './PostEditor.types';

export default function PostEditor({ value, onChange, disabled, focusRequest, showFormatting }: PostEditorProps) {
  const { palette } = usePondTheme();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  useEffect(() => { if (focusRequest) input.current?.focus(); }, [focusRequest]);
  return <View>
    {showFormatting && <MarkdownToolbar disabled={disabled} onInsertMarkdown={(before, after = '') => {
      if (disabled) return;
      const { start, end } = selection;
      const lineStart = after ? start : value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      onChange(value.slice(0, lineStart) + before + value.slice(lineStart, end) + after + value.slice(end));
      input.current?.focus();
      setTimeout(() => input.current?.setNativeProps({ selection: { start: start + before.length, end: end + before.length } }), 0);
    }} />}
    <TextInput ref={input} accessibilityLabel="Your post" multiline editable={!disabled} value={value} onChangeText={onChange}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} selectionColor={palette.accentSubtle}
      onSelectionChange={event => setSelection(event.nativeEvent.selection)}
      placeholder="What’s on your mind?" placeholderTextColor={palette.subtext}
      style={{ minHeight: 116, padding: 20, paddingLeft: 17, borderLeftWidth: 3, borderLeftColor: focused ? palette.focus : 'transparent',
        backgroundColor: palette.surface, color: palette.text, fontSize: 18, lineHeight: 28, textAlignVertical: 'top' }} />
  </View>;
}
