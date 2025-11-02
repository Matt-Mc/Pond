import React from 'react';
import { Text, Platform, Linking } from 'react-native';

// Conditionally import Markdown only for native platforms
let Markdown: any = null;
if (Platform.OS !== 'web') {
  Markdown = require('react-native-markdown-display').default;
}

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
  // Custom styles for markdown rendering to match the app theme
  const markdownStyles = {
    body: {
      color: '#e2e8f0', // slate-200
      fontSize: 16,
      lineHeight: 24,
    },
    heading1: {
      color: '#e2e8f0',
      fontSize: 24,
      fontWeight: 'bold',
      marginTop: 8,
      marginBottom: 8,
    },
    heading2: {
      color: '#e2e8f0',
      fontSize: 20,
      fontWeight: 'bold',
      marginTop: 8,
      marginBottom: 8,
    },
    heading3: {
      color: '#e2e8f0',
      fontSize: 18,
      fontWeight: 'bold',
      marginTop: 4,
      marginBottom: 4,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 8,
      color: '#e2e8f0',
      fontSize: 16,
      lineHeight: 24,
    },
    strong: {
      fontWeight: 'bold',
      color: '#f1f5f9', // slate-100
    },
    em: {
      fontStyle: 'italic',
      color: '#cbd5e1', // slate-300
    },
    link: {
      color: '#5eead4', // teal-400
      textDecorationLine: 'underline',
    },
    blockquote: {
      backgroundColor: '#1e293b', // slate-800
      borderLeftColor: '#5eead4', // teal-400
      borderLeftWidth: 4,
      paddingLeft: 12,
      paddingRight: 12,
      paddingTop: 8,
      paddingBottom: 8,
      marginVertical: 8,
    },
    code_inline: {
      backgroundColor: '#1e293b', // slate-800
      color: '#5eead4', // teal-400
      paddingHorizontal: 4,
      paddingVertical: 2,
      borderRadius: 4,
      fontFamily: 'monospace',
      fontSize: 14,
    },
    code_block: {
      backgroundColor: '#1e293b', // slate-800
      color: '#cbd5e1', // slate-300
      padding: 12,
      borderRadius: 4,
      marginVertical: 8,
      fontFamily: 'monospace',
      fontSize: 14,
    },
    fence: {
      backgroundColor: '#1e293b', // slate-800
      color: '#cbd5e1', // slate-300
      padding: 12,
      borderRadius: 4,
      marginVertical: 8,
      fontFamily: 'monospace',
      fontSize: 14,
    },
    list_item: {
      color: '#e2e8f0',
      fontSize: 16,
      marginVertical: 2,
    },
    bullet_list: {
      marginVertical: 4,
    },
    ordered_list: {
      marginVertical: 4,
    },
    hr: {
      backgroundColor: '#475569', // slate-600
      height: 1,
      marginVertical: 12,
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
            if (Platform.OS !== 'web' && href) {
              Linking.openURL(href);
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

  // On web, render as plain text since markdown-display doesn't work
  if (Platform.OS === 'web' || !Markdown) {
    return (
      <Text style={{ color: '#e2e8f0', fontSize: 16, lineHeight: 24 }}>
        {content}
      </Text>
    );
  }

  return (
    <Markdown style={markdownStyles} rules={rules}>
      {content}
    </Markdown>
  );
}
