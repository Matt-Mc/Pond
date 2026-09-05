import React from 'react';
import { Text, View, Platform } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { openExternalUrl } from '../lib/externalUrls';

import Markdown from 'react-native-markdown-display';

interface PostContentProps {
  content: string;
}

/**
 * Sanitize URL to prevent XSS attacks
 * Only allows safe protocols: http, https, mailto
 */
function sanitizeUrl(url: string): string | null {
  if (!url) return null;

  const trimmed = url.trim().toLowerCase();

  // Block javascript: and data: URLs
  if (trimmed.startsWith('javascript:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('vbscript:') ||
    trimmed.startsWith('file:')) {
    return null;
  }

  // Only allow http, https, and mailto
  if (!trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('mailto:')) {
    // If no protocol, assume https
    return `https://${url.trim()}`;
  }

  return url.trim();
}

export default function PostContent({ content }: PostContentProps) {
  const { palette: themePalette } = usePondTheme();
  const palette = {
    text: themePalette.text,
    textStrong: themePalette.text,
    subtext: themePalette.subtext,
    accent: themePalette.accent,
    page: themePalette.pageSoft,
    sand: themePalette.sand,
    sandDeep: themePalette.sandLight,
  };

  // Custom styles for markdown rendering to match the app theme
  const markdownStyles = {
    body: {
      color: palette.text,
      fontSize: 16,
      lineHeight: 26,
      fontFamily: Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined,
    },
    heading1: {
      color: palette.text,
      fontSize: 28,
      fontWeight: 'bold',
      marginTop: 16,
      marginBottom: 12,
      fontFamily: Platform.OS === 'web' ? 'Georgia, serif' : undefined,
    },
    heading2: {
      color: palette.text,
      fontSize: 24,
      fontWeight: 'bold',
      marginTop: 12,
      marginBottom: 10,
      fontFamily: Platform.OS === 'web' ? 'Georgia, serif' : undefined,
    },
    heading3: {
      color: palette.text,
      fontSize: 20,
      fontWeight: 'bold',
      marginTop: 8,
      marginBottom: 8,
      fontFamily: Platform.OS === 'web' ? 'Georgia, serif' : undefined,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 12,
      color: palette.text,
      fontSize: 16,
      lineHeight: 26,
    },
    strong: {
      fontWeight: 'bold',
      color: palette.textStrong,
    },
    em: {
      fontStyle: 'italic',
      color: palette.subtext,
    },
    link: {
      color: palette.accent,
      textDecorationLine: 'underline',
    },
    blockquote: {
      backgroundColor: palette.page,
      borderLeftColor: palette.accent,
      borderLeftWidth: 4,
      paddingLeft: 16,
      paddingRight: 16,
      paddingTop: 12,
      paddingBottom: 12,
      marginVertical: 12,
      borderRadius: 8,
      fontStyle: 'italic',
    },
    code_inline: {
      backgroundColor: palette.sand,
      color: palette.accent,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 6,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 14,
    },
    code_block: {
      backgroundColor: palette.sandDeep,
      color: palette.text,
      padding: 16,
      borderRadius: 12,
      marginVertical: 12,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 14,
    },
    fence: {
      backgroundColor: palette.sandDeep,
      color: palette.text,
      padding: 16,
      borderRadius: 12,
      marginVertical: 12,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 14,
    },
    list_item: {
      color: palette.text,
      fontSize: 16,
      marginVertical: 4,
      lineHeight: 24,
    },
    bullet_list: {
      marginVertical: 8,
    },
    ordered_list: {
      marginVertical: 8,
    },
    hr: {
      backgroundColor: palette.sand,
      height: 1,
      marginVertical: 16,
    },
  };

  // Custom rendering rules to sanitize URLs and prevent XSS
  const rules = {
    // Sanitize link URLs
    link: (node: any, children: any, parent: any, styles: any) => {
      const href = sanitizeUrl(node.attributes?.href);

      if (!href) {
        // If URL is unsafe, render as plain text
        return (
          <Text key={node.key} style={styles.link}>
            {children}
          </Text>
        );
      }

      return (
        <Text
          key={node.key}
          style={styles.link}
          onPress={() => {
            if (href) {
              void openExternalUrl(href);
            }
          }}
        >
          {children}
        </Text>
      );
    },

    // Sanitize image URLs
    image: (node: any, children: any, parent: any, styles: any) => {
      const src = sanitizeUrl(node.attributes?.src);

      // If URL is unsafe, don't render the image
      if (!src) {
        return null;
      }

      // For now, we don't render images in markdown (only through the image upload feature)
      // But if we did, we'd use a safe source
      return null;
    },
  };

  return (
    <Markdown style={markdownStyles as any} rules={rules}>
      {content}
    </Markdown>
  );
}
