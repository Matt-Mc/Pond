import React from 'react';
import { Text, Platform } from 'react-native';
import Markdown from 'react-native-markdown-display';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { openExternalUrl } from '../lib/externalUrls';

const BLOCKED_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:'];

function sanitizeUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (BLOCKED_SCHEMES.some(s => lower.startsWith(s))) return null;
  return /^(https?:|mailto:)/.test(lower) ? trimmed : `https://${trimmed}`;
}

export default function PostContent({ content }: { content: string }) {
  const { palette: p } = usePondTheme();
  const serif = Platform.OS === 'web' ? 'Georgia, serif' : undefined;
  const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
  const codeBlock = { backgroundColor: p.sandLight, color: p.text, padding: 16, borderRadius: 12, marginVertical: 12, fontFamily: mono, fontSize: 14 };
  const heading = (fontSize: number, marginTop: number, marginBottom: number) => ({ color: p.text, fontSize, fontWeight: 'bold', marginTop, marginBottom, fontFamily: serif });

  const styles = {
    body: { color: p.text, fontSize: 16, lineHeight: 26, fontFamily: Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined },
    heading1: heading(28, 16, 12), heading2: heading(24, 12, 10), heading3: heading(20, 8, 8),
    paragraph: { marginTop: 0, marginBottom: 12, color: p.text, fontSize: 16, lineHeight: 26 },
    strong: { fontWeight: 'bold', color: p.text },
    em: { fontStyle: 'italic', color: p.subtext },
    link: { color: p.accent, textDecorationLine: 'underline' },
    blockquote: { backgroundColor: p.pageSoft, borderLeftColor: p.accent, borderLeftWidth: 4, paddingHorizontal: 16, paddingVertical: 12, marginVertical: 12, borderRadius: 8, fontStyle: 'italic' },
    code_inline: { backgroundColor: p.sand, color: p.accent, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, fontFamily: mono, fontSize: 14 },
    code_block: codeBlock, fence: codeBlock,
    list_item: { color: p.text, fontSize: 16, marginVertical: 4, lineHeight: 24 },
    bullet_list: { marginVertical: 8 }, ordered_list: { marginVertical: 8 },
    hr: { backgroundColor: p.sand, height: 1, marginVertical: 16 },
  };

  const rules = {
    link: (node: any, children: any, _parent: any, s: any) => {
      const href = sanitizeUrl(node.attributes?.href);
      return <Text key={node.key} style={s.link} onPress={href ? () => void openExternalUrl(href) : undefined}>{children}</Text>;
    },
    image: () => null,
  };

  return <Markdown style={styles as any} rules={rules}>{content}</Markdown>;
}