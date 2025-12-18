import React from 'react';
import { View, Text, ScrollView, Platform } from 'react-native';
import { Pressable } from '../../components/ui/pressable';

interface MarkdownToolbarProps {
  onInsertMarkdown: (before: string, after?: string) => void;
}

interface MarkdownButton {
  label: string;
  before: string;
  after?: string;
  tooltip: string;
}

const MARKDOWN_BUTTONS: MarkdownButton[] = [
  { label: 'B', before: '**', after: '**', tooltip: 'Bold' },
  { label: 'I', before: '*', after: '*', tooltip: 'Italic' },
  { label: 'H1', before: '# ', tooltip: 'Heading 1' },
  { label: 'H2', before: '## ', tooltip: 'Heading 2' },
  { label: 'H3', before: '### ', tooltip: 'Heading 3' },
  { label: '[]', before: '[', after: '](url)', tooltip: 'Link' },
  { label: '•', before: '- ', tooltip: 'Bullet List' },
  { label: '1.', before: '1. ', tooltip: 'Numbered List' },
  { label: '`', before: '`', after: '`', tooltip: 'Inline Code' },
  { label: '```', before: '```\n', after: '\n```', tooltip: 'Code Block' },
  { label: '>', before: '> ', tooltip: 'Quote' },
  { label: '---', before: '\n---\n', tooltip: 'Horizontal Line' },
];

export default function MarkdownToolbar({ onInsertMarkdown }: MarkdownToolbarProps) {
  return (
    <View className="mb-3">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={Platform.OS === 'web'}
        contentContainerStyle={{ gap: 4 }}
        style={Platform.OS === 'web' ? { paddingBottom: 6 } : {}}
      >
        {MARKDOWN_BUTTONS.map((button, index) => (
          <Pressable
            key={index}
            onPress={() => onInsertMarkdown(button.before, button.after)}
            className="bg-slate-700 border border-slate-600 px-3 py-1.5 min-w-[36px] items-center justify-center"
            style={{ borderRadius: 4 }}
            // @ts-ignore - title attribute works on web for tooltips
            title={button.tooltip}
            accessibilityLabel={button.tooltip}
            accessibilityHint={`Insert ${button.tooltip.toLowerCase()} markdown`}
          >
            <Text
              className="text-slate-200 text-xs font-semibold"
              style={button.label === 'B' ? { fontWeight: 'bold' } : button.label === 'I' ? { fontStyle: 'italic' } : {}}
            >
              {button.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text className="text-slate-500 text-xs mt-2">
        Tip: Select text before clicking a button to wrap it with formatting
      </Text>
    </View>
  );
}
