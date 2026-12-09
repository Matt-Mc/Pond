import React, { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { PostEditorProps } from './PostEditor.types';
import { Pressable } from './ui';

const BUTTONS: [string, string, string, string?][] = [
  ['B', 'Bold', '**', '**'], ['I', 'Italic', '*', '*'], ['H1', 'Heading 1', '# '],
  ['H2', 'Heading 2', '## '], ['H3', 'Heading 3', '### '], ['↗', 'Link', '[', '](url)'],
  ['•', 'Bullet List', '- '], ['1.', 'Numbered List', '1. '], ['`', 'Inline Code', '`', '`'],
  ['```', 'Code Block', '```\n', '\n```'], ['“ ”', 'Quote', '> '], ['---', 'Horizontal Line', '\n---\n'],
];
const COMMON = new Set(['Bold', 'Italic', 'Link', 'Bullet List', 'Quote']);

export default function PostEditor({ value, onChange, disabled, focusRequest, showFormatting }: PostEditorProps) {
  const { palette } = usePondTheme();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [more, setMore] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  useEffect(() => { if (focusRequest) input.current?.focus(); }, [focusRequest]);

  const insert = (before: string, after = '') => {
    if (disabled) return;
    const { start, end } = selection;
    const ls = after ? start : value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    onChange(value.slice(0, ls) + before + value.slice(ls, end) + after + value.slice(end));
    input.current?.focus();
    setTimeout(() => input.current?.setNativeProps({ selection: { start: start + before.length, end: end + before.length } }), 0);
  };

  return (
    <View>
      {showFormatting && (
        <View className="bg-pond-page-soft border-b border-pond-border-light" style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
            {BUTTONS.filter(([, tip]) => more || COMMON.has(tip)).map(([label, tip, before, after]) => (
              <Pressable key={tip} disabled={disabled} onPress={() => insert(before, after)}
                style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
                className="rounded-lg hover:bg-pond-sand-light" accessibilityLabel={tip} accessibilityHint={`Insert ${tip.toLowerCase()} markdown`}>
                <Text className="text-pond-text text-base font-medium" style={label === 'B' ? { fontWeight: 'bold' } : label === 'I' ? { fontStyle: 'italic' } : undefined}>{label}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityLabel="More formatting" accessibilityState={{ expanded: more, disabled }} disabled={disabled} onPress={() => setMore(v => !v)}
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text className="text-pond-text text-base">···</Text>
            </Pressable>
          </View>
        </View>
      )}
      <TextInput
        ref={input} accessibilityLabel="Your post" multiline editable={!disabled} value={value} onChangeText={onChange}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} selectionColor={palette.accentSubtle}
        onSelectionChange={e => setSelection(e.nativeEvent.selection)} placeholder="What’s on your mind?" placeholderTextColor={palette.subtext}
        style={{
          minHeight: 116, padding: 20, paddingLeft: 17, borderLeftWidth: 3, borderLeftColor: focused ? palette.focus : 'transparent',
          backgroundColor: palette.surface, color: palette.text, fontSize: 18, lineHeight: 28, textAlignVertical: 'top',
        }}
      />
    </View>
  );
}
