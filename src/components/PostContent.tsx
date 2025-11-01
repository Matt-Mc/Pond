import React from 'react';
import { Text, Platform } from 'react-native';

// Conditionally import Markdown only for native platforms
let Markdown: any = null;
if (Platform.OS !== 'web') {
  Markdown = require('react-native-markdown-display').default;
}

interface PostContentProps {
  content: string;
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

  // On web, render as plain text since markdown-display doesn't work
  if (Platform.OS === 'web' || !Markdown) {
    return (
      <Text style={{ color: '#e2e8f0', fontSize: 16, lineHeight: 24 }}>
        {content}
      </Text>
    );
  }

  return (
    <Markdown style={markdownStyles}>
      {content}
    </Markdown>
  );
}
