import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import type { Theme } from '@/theme/tokens';

type ReasoningProps = {
  text: string;
  theme: Theme;
};

export function ReasoningRow({ text, theme }: ReasoningProps) {
  const [expanded, setExpanded] = useState(false);
  const summary = text.split(/[.!?]\s/)[0]?.trim() ?? text;

  return (
    <View>
      <Pressable
        onPress={() => setExpanded((value) => !value)}
        style={styles.logRow}
        accessibilityLabel={expanded ? 'Hide thinking' : 'Show thinking'}
      >
        <Icon name={expanded ? 'chevron.down' : 'chevron.right'} size={11} color={theme.secondary} />
        <Icon name="brain.head.profile" size={14} color={theme.secondary} />
        <Text style={[styles.summary, { color: theme.text }]} numberOfLines={1}>
          Thought
        </Text>
        {!expanded ? (
          <Text style={[styles.detail, { color: theme.secondary }]} numberOfLines={1}>
            {summary}
          </Text>
        ) : null}
      </Pressable>
      {expanded ? (
        <Text style={[styles.expandedText, { color: theme.text }]}>{text}</Text>
      ) : null}
    </View>
  );
}

export type ToolCall = {
  name: string;
  status?: string;
};

type ToolCallsProps = {
  tools: ToolCall[];
  theme: Theme;
};

export function ToolCallsGroup({ tools, theme }: ToolCallsProps) {
  const [expanded, setExpanded] = useState(false);
  if (tools.length === 0) return null;

  if (tools.length === 1) {
    return <ToolCallRow tool={tools[0]} theme={theme} />;
  }

  return (
    <View>
      <Pressable
        onPress={() => setExpanded((value) => !value)}
        style={styles.logRow}
        accessibilityLabel={expanded ? 'Hide tool calls' : 'Show tool calls'}
      >
        <Icon name={expanded ? 'chevron.down' : 'chevron.right'} size={11} color={theme.secondary} />
        <Icon name="hammer" size={14} color={theme.secondary} />
        <Text style={[styles.summary, { color: theme.text }]}>
          {expanded ? 'Hide tool calls' : `${tools.length} tool calls`}
        </Text>
      </Pressable>
      {expanded
        ? tools.map((tool, index) => <ToolCallRow key={`${tool.name}-${index}`} tool={tool} theme={theme} />)
        : null}
    </View>
  );
}

function ToolCallRow({ tool, theme }: { tool: ToolCall; theme: Theme }) {
  const failed = tool.status === 'failed' || tool.status === 'error';
  return (
    <View style={styles.logRow}>
      <View style={{ width: 11 }} />
      <Icon name="hammer" size={13} color={failed ? '#FF453A' : theme.secondary} />
      <Text style={[styles.summary, { color: theme.text }]} numberOfLines={1}>
        {tool.name}
      </Text>
      <Text style={[styles.detail, { color: failed ? '#FF453A' : theme.secondary }]} numberOfLines={1}>
        {tool.status ?? 'done'}
      </Text>
    </View>
  );
}

export type ApprovalContent = {
  description: string;
  command?: string;
  scope?: string;
};

type ApprovalProps = {
  approval: ApprovalContent;
  theme: Theme;
};

export function ApprovalCard({ approval, theme }: ApprovalProps) {
  const [resolved, setResolved] = useState<string | null>(null);

  return (
    <View style={[styles.approvalCard, { backgroundColor: theme.surface }]}>
      <View style={styles.approvalHeader}>
        <Icon name="exclamationmark.triangle" size={15} color="#FFD60A" />
        <Text style={[styles.approvalTitle, { color: theme.text }]}>Approval required</Text>
      </View>
      <Text style={[styles.approvalDescription, { color: theme.text }]}>{approval.description}</Text>
      {approval.command ? (
        <View style={[styles.commandBlock, { backgroundColor: theme.raised }]}>
          <Text style={[styles.commandText, { color: theme.text }]}>{approval.command}</Text>
        </View>
      ) : null}
      {approval.scope ? (
        <Text style={[styles.scopeText, { color: theme.secondary }]}>{approval.scope}</Text>
      ) : null}
      {resolved ? (
        <Text style={[styles.resolvedText, { color: theme.secondary }]}>{resolved}</Text>
      ) : (
        <View style={styles.approvalActions}>
          <Pressable
            onPress={() => setResolved('Allowed once')}
            style={[styles.primaryApproval, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.primaryApprovalLabel, { color: theme.onAccent }]}>Allow once</Text>
          </Pressable>
          <Pressable
            onPress={() => setResolved('Always allowed')}
            style={[styles.secondaryApproval, { borderColor: theme.separator }]}
          >
            <Text style={[styles.secondaryApprovalLabel, { color: theme.text }]}>Always allow</Text>
          </Pressable>
          <Pressable onPress={() => setResolved('Denied')} style={styles.denyApproval}>
            <Text style={styles.denyLabel}>Deny</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export type ClarificationContent = {
  question: string;
  options: string[];
};

export function ClarificationCard({ clarification, theme }: { clarification: ClarificationContent; theme: Theme }) {
  const [answer, setAnswer] = useState<string | null>(null);

  return (
    <View style={[styles.approvalCard, { backgroundColor: theme.surface }]}>
      <View style={styles.approvalHeader}>
        <Icon name="questionmark.circle" size={15} color={theme.accent} />
        <Text style={[styles.approvalTitle, { color: theme.text }]}>Quick question</Text>
      </View>
      <Text style={[styles.approvalDescription, { color: theme.text }]}>{clarification.question}</Text>
      {answer ? (
        <Text style={[styles.resolvedText, { color: theme.secondary }]}>Answered: {answer}</Text>
      ) : (
        <View style={styles.approvalActions}>
          {clarification.options.map((option) => (
            <Pressable
              key={option}
              onPress={() => setAnswer(option)}
              style={[styles.secondaryApproval, { borderColor: theme.separator }]}
            >
              <Text style={[styles.secondaryApprovalLabel, { color: theme.text }]}>{option}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 28,
    paddingHorizontal: 2,
  },
  summary: { fontSize: 12, fontWeight: '500' },
  detail: { fontSize: 12, flex: 1 },
  expandedText: { fontSize: 13, lineHeight: 18, paddingLeft: 33, paddingBottom: 6 },
  approvalCard: { borderRadius: 16, padding: 16, gap: 12 },
  approvalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  approvalTitle: { fontSize: 17, fontWeight: '600' },
  approvalDescription: { fontSize: 15, lineHeight: 20 },
  commandBlock: { borderRadius: 8, padding: 10 },
  commandText: { fontSize: 13, fontFamily: 'Menlo' },
  scopeText: { fontSize: 12 },
  resolvedText: { fontSize: 13 },
  approvalActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  primaryApproval: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 9 },
  primaryApprovalLabel: { fontSize: 15, fontWeight: '600' },
  secondaryApproval: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryApprovalLabel: { fontSize: 15, fontWeight: '500' },
  denyApproval: { paddingHorizontal: 10, paddingVertical: 9 },
  denyLabel: { fontSize: 15, color: '#FF453A', fontWeight: '500' },
});
