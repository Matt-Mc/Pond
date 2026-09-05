import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Pressable } from '../../components/ui/pressable';

interface MarkdownToolbarProps {
  onInsertMarkdown: (before: string, after?: string) => void;
  disabled?: boolean;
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

export default function MarkdownToolbar({ onInsertMarkdown, disabled }: MarkdownToolbarProps) {
  const [more, setMore] = useState(false);
  const common = ['Bold', 'Italic', 'Link', 'Bullet List', 'Quote'];
  return (
    <View className="bg-pond-page-soft border-b border-pond-border-light" style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
        {MARKDOWN_BUTTONS.filter(button => more || common.includes(button.tooltip)).map((button, index) => (
          <Pressable
            key={index}
            disabled={disabled}
            onPress={() => onInsertMarkdown(button.before, button.after)}
            style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
            className="rounded-lg hover:bg-pond-sand-light"
            // @ts-ignore - title attribute works on web for tooltips
            title={button.tooltip}
            accessibilityLabel={button.tooltip}
            accessibilityHint={`Insert ${button.tooltip.toLowerCase()} markdown`}
          >
            <Text
              className="text-pond-text text-base font-medium"
              style={button.label === 'B' ? { fontWeight: 'bold' } : button.label === 'I' ? { fontStyle: 'italic' } : {}}
            >
              {button.tooltip === 'Link' ? '↗' : button.tooltip === 'Quote' ? '“ ”' : button.label}
            </Text>
          </Pressable>
        ))}
        <Pressable accessibilityLabel="More formatting" accessibilityState={{ expanded: more, disabled }} disabled={disabled}
          onPress={() => setMore(!more)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text className="text-pond-text text-base">···</Text>
        </Pressable>
      </View>
    </View>
  );
}
