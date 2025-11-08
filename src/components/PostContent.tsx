import React from 'react';
import { Text, View, Platform, Linking } from 'react-native';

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

  // On web, use simple markdown parser
  if (Platform.OS === 'web' || !Markdown) {
    // Simple markdown parser for web
    const parseMarkdown = (text: string) => {
      const lines = text.split('\n');
      const elements: JSX.Element[] = [];
      let key = 0;
      let inCodeBlock = false;
      let codeBlockContent: string[] = [];

      for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        // Code blocks ```
        if (line.trim().startsWith('```')) {
          if (inCodeBlock) {
            // End code block
            elements.push(
              <Text key={key++} style={{ backgroundColor: '#1e293b', color: '#cbd5e1', padding: 12, borderRadius: 4, marginVertical: 8, fontFamily: 'monospace', fontSize: 14 }}>
                {codeBlockContent.join('\n')}
              </Text>
            );
            codeBlockContent = [];
            inCodeBlock = false;
          } else {
            // Start code block
            inCodeBlock = true;
          }
          continue;
        }

        if (inCodeBlock) {
          codeBlockContent.push(line);
          continue;
        }

        // Headers (must come before list items to avoid conflict with ###)
        if (line.startsWith('### ')) {
          elements.push(
            <Text key={key++} style={{ color: '#e2e8f0', fontSize: 18, fontWeight: 'bold', marginTop: 4, marginBottom: 4 }}>
              {line.substring(4)}
            </Text>
          );
          continue;
        }
        if (line.startsWith('## ')) {
          elements.push(
            <Text key={key++} style={{ color: '#e2e8f0', fontSize: 20, fontWeight: 'bold', marginTop: 8, marginBottom: 8 }}>
              {line.substring(3)}
            </Text>
          );
          continue;
        }
        if (line.startsWith('# ')) {
          elements.push(
            <Text key={key++} style={{ color: '#e2e8f0', fontSize: 24, fontWeight: 'bold', marginTop: 8, marginBottom: 8 }}>
              {line.substring(2)}
            </Text>
          );
          continue;
        }

        // Blockquote
        if (line.startsWith('> ')) {
          elements.push(
            <Text key={key++} style={{ backgroundColor: '#1e293b', borderLeftColor: '#5eead4', borderLeftWidth: 4, paddingLeft: 12, paddingRight: 12, paddingVertical: 8, marginVertical: 8, color: '#e2e8f0', fontSize: 16 }}>
              {line.substring(2)}
            </Text>
          );
          continue;
        }

        // Horizontal rule
        if (line.trim() === '---' || line.trim() === '***' || line.trim() === '___') {
          elements.push(
            <View key={key++} style={{ backgroundColor: '#475569', height: 1, marginVertical: 12 }} />
          );
          continue;
        }

        // Bullet list
        if (line.match(/^[\-\*\+]\s/)) {
          const processInline = processInlineMarkdown;
          elements.push(
            <Text key={key++} style={{ color: '#e2e8f0', fontSize: 16, marginVertical: 2, marginLeft: 16 }}>
              • {processInline(line.substring(2))}
            </Text>
          );
          continue;
        }

        // Numbered list
        if (line.match(/^\d+\.\s/)) {
          const processInline = processInlineMarkdown;
          const number = line.match(/^(\d+)\.\s/)?.[1];
          elements.push(
            <Text key={key++} style={{ color: '#e2e8f0', fontSize: 16, marginVertical: 2, marginLeft: 16 }}>
              {number}. {processInline(line.substring(number!.length + 2))}
            </Text>
          );
          continue;
        }

        // Process inline markdown
        const processInlineMarkdown = (text: string) => {
          const parts: (string | JSX.Element)[] = [];
          let remaining = text;
          let partKey = 0;

          while (remaining.length > 0) {
            // Inline code `code` - check this BEFORE bold/italic to avoid conflicts
            const codeMatch = remaining.match(/^`([^`]+)`/);
            if (codeMatch) {
              parts.push(
                <Text key={partKey++} style={{ backgroundColor: '#1e293b', color: '#5eead4', paddingHorizontal: 4, paddingVertical: 2, fontFamily: 'monospace', fontSize: 14 }}>
                  {codeMatch[1]}
                </Text>
              );
              remaining = remaining.substring(codeMatch[0].length);
              continue;
            }

            // Bold **text**
            const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/);
            if (boldMatch) {
              parts.push(
                <Text key={partKey++} style={{ fontWeight: 'bold', color: '#f1f5f9' }}>
                  {boldMatch[1]}
                </Text>
              );
              remaining = remaining.substring(boldMatch[0].length);
              continue;
            }

            // Italic *text* (must come after bold to avoid matching first * of **)
            const italicMatch = remaining.match(/^\*([^*]+)\*/);
            if (italicMatch) {
              parts.push(
                <Text key={partKey++} style={{ fontStyle: 'italic', color: '#cbd5e1' }}>
                  {italicMatch[1]}
                </Text>
              );
              remaining = remaining.substring(italicMatch[0].length);
              continue;
            }

            // Links [text](url)
            const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
            if (linkMatch) {
              const href = sanitizeUrl(linkMatch[2]);
              if (href) {
                parts.push(
                  <Text
                    key={partKey++}
                    style={{ color: '#5eead4', textDecorationLine: 'underline' }}
                    onPress={() => {
                      if (typeof window !== 'undefined' && href) {
                        window.open(href, '_blank');
                      }
                    }}
                  >
                    {linkMatch[1]}
                  </Text>
                );
              } else {
                parts.push(linkMatch[1]);
              }
              remaining = remaining.substring(linkMatch[0].length);
              continue;
            }

            // Regular text
            parts.push(remaining[0]);
            remaining = remaining.substring(1);
          }

          return parts;
        };

        // Empty line
        if (line.trim() === '') {
          elements.push(<Text key={key++}>{'\n'}</Text>);
          continue;
        }

        // Regular paragraph with inline processing
        elements.push(
          <Text key={key++} style={{ color: '#e2e8f0', fontSize: 16, lineHeight: 24, marginBottom: 8 }}>
            {processInlineMarkdown(line)}
          </Text>
        );
      }

      return elements;
    };

    return <>{parseMarkdown(content)}</>;
  }

  return (
    <Markdown style={markdownStyles} rules={rules}>
      {content}
    </Markdown>
  );
}
