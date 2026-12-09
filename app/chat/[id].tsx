import { useLocalSearchParams } from 'expo-router';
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

import { GlassSurface } from '@/glass/GlassSurface';
import { HermesGateway } from '@/networking/gateway';
import type { HostConfig } from '@/networking/host';
import { getSessionMessages } from '@/networking/rest';
import { loadHost } from '@/storage/secure';
import { colors, radii } from '@/theme/tokens';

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
  const { id } = useLocalSearchParams<{ id: string }>();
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
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {loading ? <ActivityIndicator color={colors.accent} style={styles.spinner} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Say something to Junto</Text>
            <Text style={styles.emptyBody}>He will look up when you type.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.agentBubble]}>
            <Text style={styles.bubbleText}>{item.text}</Text>
          </View>
        )}
      />

      <GlassSurface style={styles.composer} effect="clear">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message"
          placeholderTextColor={colors.textSecondary}
          style={styles.composerInput}
          multiline
        />
        <Pressable onPress={send} style={styles.sendButton}>
          <Text style={styles.sendLabel}>↑</Text>
        </Pressable>
      </GlassSurface>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  spinner: { paddingTop: 16 },
  error: { color: '#F87171', paddingHorizontal: 20, paddingTop: 8 },
  list: { padding: 16, gap: 10 },
  emptyState: { paddingTop: 64, alignItems: 'center', gap: 6 },
  emptyTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '600' },
  emptyBody: { color: colors.textSecondary, fontSize: 14 },
  bubble: { borderRadius: radii.card, padding: 12, maxWidth: '88%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: 'rgba(251,146,64,0.16)' },
  agentBubble: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.06)' },
  bubbleText: { color: colors.textPrimary, fontSize: 15, lineHeight: 21 },
  composer: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: radii.capsule,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerInput: { flex: 1, color: colors.textPrimary, fontSize: 15, maxHeight: 120 },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendLabel: { color: '#1A1006', fontWeight: '800', fontSize: 17 },
});
