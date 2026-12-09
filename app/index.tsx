import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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
import { Dot } from '@/components/Dot';
import { normalizeHostURL, type HostConfig } from '@/networking/host';
import { listSessions, sessionIdentifier, type SessionRow } from '@/networking/rest';
import { clearHost, loadHost, saveHost } from '@/storage/secure';
import { colors, radii } from '@/theme/tokens';

export default function SessionsScreen() {
  const router = useRouter();
  const envHost = Boolean(process.env.EXPO_PUBLIC_HOST_URL);
  const [host, setHost] = useState<HostConfig | null>(null);
  const [hostDraft, setHostDraft] = useState('');
  const [tokenDraft, setTokenDraft] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadHost().then((saved) => {
      if (saved) {
        setHost(saved);
        setHostDraft(saved.baseURL);
        setTokenDraft(saved.token ?? '');
      }
    });
  }, []);

  const refresh = useCallback(async (target: HostConfig) => {
    setLoading(true);
    setError(null);
    try {
      const page = await listSessions(target);
      setSessions(page.sessions);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (host) refresh(host);
  }, [host, refresh]);

  const connect = useCallback(async () => {
    const baseURL = normalizeHostURL(hostDraft);
    if (!baseURL) return;
    const next: HostConfig = { baseURL, token: tokenDraft.trim() || undefined };
    await saveHost(next);
    setHost(next);
  }, [hostDraft, tokenDraft]);

  const disconnect = useCallback(async () => {
    await clearHost();
    setHost(null);
    setSessions([]);
    setHostDraft('');
    setTokenDraft('');
  }, []);

  const openSession = useCallback(
    (row: SessionRow) => {
      const id = sessionIdentifier(row);
      if (!id) return;
      router.push({ pathname: '/chat/[id]', params: { id } });
    },
    [router]
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Junto</Text>
          <Text style={styles.subtitle}>A little dot for your Hermes gateway</Text>
        </View>
        <Dot size={64} />
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push({ pathname: '/chat/[id]', params: { id: 'new' } })}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryLabel}>New chat</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/voice')} style={styles.secondaryButton}>
          <Text style={styles.secondaryLabel}>Voice</Text>
        </Pressable>
      </View>

      {envHost ? null : (
        <GlassSurface style={styles.connectCard}>
          <TextInput
            value={hostDraft}
            onChangeText={setHostDraft}
            placeholder="https://your-host.tailnet.ts.net"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
          <TextInput
            value={tokenDraft}
            onChangeText={setTokenDraft}
            placeholder="Access token (optional)"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={styles.input}
          />
          <View style={styles.row}>
            <Pressable onPress={connect} style={styles.primaryButton}>
              <Text style={styles.primaryLabel}>Connect</Text>
            </Pressable>
            {host ? (
              <Pressable onPress={disconnect} style={styles.secondaryButton}>
                <Text style={styles.secondaryLabel}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </GlassSurface>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading ? <ActivityIndicator color={colors.accent} style={styles.spinner} /> : null}

      <FlatList
        data={sessions}
        keyExtractor={(row, index) => sessionIdentifier(row) ?? String(index)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openSession(item)}
            accessibilityRole="button"
            accessibilityLabel={String(item.title ?? 'Untitled session')}
          >
            <GlassSurface style={styles.sessionRow}>
              <Text style={styles.sessionTitle} numberOfLines={1}>
                {String(item.title ?? 'Untitled session')}
              </Text>
              <Text style={styles.sessionMeta} numberOfLines={1}>
                {String(item.profile ?? 'default')} · {sessionIdentifier(item) ?? '—'}
              </Text>
            </GlassSurface>
          </Pressable>
        )}
        ListEmptyComponent={
          host && !loading ? <Text style={styles.empty}>No sessions yet</Text> : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { flex: 1, paddingRight: 12 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '700' },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginTop: 2 },
  connectCard: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 14,
    borderRadius: radii.card,
    gap: 10,
  },
  input: {
    color: colors.textPrimary,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  row: { flexDirection: 'row', gap: 10 },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryLabel: { color: '#1A1006', fontWeight: '700', fontSize: 15 },
  secondaryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  secondaryLabel: { color: colors.textSecondary, fontSize: 15 },
  error: { color: '#F87171', paddingHorizontal: 20, paddingTop: 8 },
  spinner: { paddingTop: 12 },
  list: { padding: 16, gap: 10 },
  sessionRow: { borderRadius: radii.card, padding: 14 },
  sessionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '600' },
  sessionMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  empty: { color: colors.textSecondary, textAlign: 'center', paddingTop: 24 },
});
