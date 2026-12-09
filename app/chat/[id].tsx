import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DotShader } from '@/components/DotShader';
import { Icon } from '@/components/Icon';
import { GlassSurface } from '@/glass/GlassSurface';
import { HermesGateway } from '@/networking/gateway';
import type { HostConfig } from '@/networking/host';
import { getSessionMessages } from '@/networking/rest';
import { loadHost } from '@/storage/secure';
import { useTheme } from '@/theme/tokens';

type TranscriptMessage = {
  id: string;
  role: string;
  text: string;
};

function decodeMessage(raw: unknown, index: number): TranscriptMessage {
  if (typeof raw !== 'object' || raw === null) {
    return { id: String(index), role: 'unknown', text: String(raw) };
  }
  const row = raw as Record<string, unknown>;
  const role = typeof row.role === 'string' ? row.role : 'assistant';
  const content = row.content ?? row.text ?? '';
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  const id = typeof row.message_id === 'string' ? row.message_id : String(index);
  return { id, role, text };
}

export default function ChatScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const [host, setHost] = useState<HostConfig | null>(null);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const gateway = useMemo(() => (host ? new HermesGateway(host) : null), [host]);

  useEffect(() => {
    loadHost().then(setHost);
  }, []);

  useEffect(() => {
    if (!host || !id || id === 'new') {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getSessionMessages(host, id)
      .then((rows) => {
        if (!cancelled) setMessages(rows.map(decodeMessage));
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Failed to load');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [host, id]);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text || !gateway || !id) return;
    setDraft('');
    setMessages((current) => [
      ...current,
      { id: `local-${Date.now()}`, role: 'user', text },
    ]);
    try {
      await gateway.connect();
      await gateway.call('prompt.submit', {
        session_id: id,
        profile: host?.profile ?? null,
        text,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Send failed');
    }
  }, [draft, gateway, host?.profile, id]);

  return (
    <>
      <Stack.Screen options={{ title: title ?? (id === 'new' ? 'New chat' : 'Chat') }} />
      <SafeAreaView style={[styles.screen, { backgroundColor: theme.canvas }]} edges={['bottom']}>
        {loading ? <ActivityIndicator color={theme.accent} style={styles.spinner} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={[styles.emptyTitle, { color: theme.secondary }]}>
                Say something to Junto
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isUser = item.role === 'user';
            if (isUser) {
              return (
                <View style={styles.userRow}>
                  <View style={[styles.userBubble, { backgroundColor: theme.userBubble }]}>
                    <Text style={[styles.userText, { color: theme.text }]}>{item.text}</Text>
                  </View>
                </View>
              );
            }
            return (
              <View style={styles.agentTurn}>
                <View style={styles.agentHeader}>
                  <Icon name="sparkles" size={11} color={theme.accent} />
                </View>
                <Text style={[styles.agentText, { color: theme.text }]}>{item.text}</Text>
              </View>
            );
          }}
        />

        <Pressable
          onPress={() => router.push('/voice')}
          accessibilityLabel="Voice mode"
          style={styles.dotHeader}
        >
          <DotShader size={66} tint={theme.accent} background={theme.canvas} />
        </Pressable>

        <View style={styles.controls}>
          <Pressable style={styles.controlChip} accessibilityLabel="Choose workspace path">
            <Icon name="folder" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>junto</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </Pressable>
          <Pressable style={styles.controlChip} accessibilityLabel="Choose git branch">
            <Icon name="arrow.triangle.branch" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>main</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </Pressable>
          <Pressable style={styles.controlChip} accessibilityLabel="Profile: default">
            <Icon name="person.crop.circle" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>default</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </Pressable>
        </View>

        <GlassSurface style={styles.composer} effect="clear">
          <Pressable style={[styles.composerCircle, { backgroundColor: theme.fill }]} accessibilityLabel="Add">
            <Icon name="plus" size={18} color={theme.text} />
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message"
            placeholderTextColor={theme.secondary}
            style={[styles.composerInput, { color: theme.text }]}
            multiline
          />
          <Pressable style={styles.modelChip} accessibilityLabel="Model settings">
            <Icon name="sparkles" size={14} color={theme.secondary} />
            <Text style={[styles.modelLabel, { color: theme.secondary }]}>Hermes 4</Text>
            <Icon name="chevron.down" size={9} color={theme.secondary} />
          </Pressable>
          <Pressable style={styles.composerIcon} accessibilityLabel="Dictate">
            <Icon name="mic.fill" size={18} color={theme.text} />
            <Icon name="chevron.right" size={9} color={theme.secondary} />
          </Pressable>
          <Pressable
            onPress={send}
            style={[styles.sendButton, { backgroundColor: theme.accent }]}
            accessibilityLabel="Send"
          >
            <Icon name="arrow.up" size={16} color={theme.onAccent} weight="bold" />
          </Pressable>
        </GlassSurface>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  spinner: { paddingTop: 16 },
  error: { color: '#FF453A', paddingHorizontal: 20, paddingTop: 8 },
  list: { paddingHorizontal: 16, paddingTop: 74, paddingBottom: 18, gap: 14 },
  emptyState: { paddingTop: 40, alignItems: 'center' },
  emptyTitle: { fontSize: 17 },
  userRow: { alignItems: 'flex-end' },
  userBubble: {
    maxWidth: '82%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  userText: { fontSize: 17, lineHeight: 22 },
  agentTurn: { gap: 4 },
  agentHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agentText: { fontSize: 17, lineHeight: 23 },
  dotHeader: {
    position: 'absolute',
    top: 2,
    left: 0,
    right: 0,
    alignItems: 'center',
    height: 66,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  controlChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  controlLabel: { fontSize: 15 },
  composer: {
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 26,
    paddingHorizontal: 6,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  composerCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  composerInput: { flex: 1, fontSize: 17, maxHeight: 120, paddingTop: 5, paddingBottom: 5 },
  modelChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  modelLabel: { fontSize: 13, fontWeight: '500' },
  composerIcon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1, width: 36, height: 32 },
  sendButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
