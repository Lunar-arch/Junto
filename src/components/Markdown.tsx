import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Theme } from '@/theme/tokens';

type Props = {
  text: string;
  theme: Theme;
};

type Block = { kind: 'text'; value: string } | { kind: 'code'; value: string; language?: string };

function splitBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const pattern = /```([\w+-]*)\n([\s\S]*?)```/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) {
      blocks.push({ kind: 'text', value: text.slice(last, match.index) });
    }
    blocks.push({ kind: 'code', language: match[1] || undefined, value: match[2].replace(/\n$/, '') });
    last = match.index + match[0].length;
  }
  if (last < text.length) blocks.push({ kind: 'text', value: text.slice(last) });
  return blocks.filter((block) => (block.kind === 'code' ? block.value.length > 0 : block.value.trim().length > 0));
}

function inlineRuns(line: string, theme: Theme, keyPrefix: string) {
  const tokens = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = line.split(tokens);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <Text key={key} style={{ fontWeight: '600' }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <Text key={key} style={{ fontStyle: 'italic' }}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <Text key={key} style={[styles.inlineCode, { backgroundColor: theme.fill, color: theme.text }]}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <Text key={key} style={{ color: theme.accent }}>
          {link[1]}
        </Text>
      );
    }
    return <Text key={key}>{part}</Text>;
  });
}

export function Markdown({ text, theme }: Props) {
  const blocks = splitBlocks(text);
  return (
    <View style={{ gap: 10 }}>
      {blocks.map((block, index) => {
        if (block.kind === 'code') {
          return (
            <View
              key={`code-${index}`}
              style={[styles.codeBlock, { backgroundColor: theme.scheme === 'dark' ? '#151518' : '#F2F2F7' }]}
            >
              <Text style={[styles.codeText, { color: theme.text }]}>{block.value}</Text>
            </View>
          );
        }
        const lines = block.value.split('\n').filter((line) => line.length > 0);
        return (
          <View key={`text-${index}`} style={{ gap: 6 }}>
            {lines.map((line, lineIndex) => (
              <Text
                key={`line-${lineIndex}`}
                style={[styles.paragraph, { color: theme.text }]}
              >
                {inlineRuns(line, theme, `${index}-${lineIndex}`)}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  paragraph: { fontSize: 17, lineHeight: 23 },
  codeBlock: { borderRadius: 14, padding: 12 },
  codeText: { fontSize: 13, lineHeight: 19, fontFamily: 'Menlo' },
  inlineCode: { fontSize: 15, fontFamily: 'Menlo', borderRadius: 4 },
});
