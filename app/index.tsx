import { Link, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DotShader } from '@/components/DotShader';
import { ContextMenu, type MenuAnchor, type MenuItem } from '@/components/ContextMenu';
import SettingsScreen from './settings';
import { SessionListSkeleton } from '@/components/Skeleton';
import { Icon } from '@/components/Icon';
import { GlassSurface } from '@/glass/GlassSurface';
import { normalizeHostURL, type HostConfig } from '@/networking/host';
import { listSessions, sessionIdentifier, type SessionRow } from '@/networking/rest';
import { cacheValue, readCached, sessionsCacheKey } from '@/storage/cache';
import { clearHost, loadHost, saveHost } from '@/storage/secure';
import { useTheme } from '@/theme/tokens';

const utilityLinks = [
  { title: 'Tasks', icon: 'calendar.badge.clock' },
  { title: 'Kanban', icon: 'rectangle.split.3x1' },
  { title: 'Skills', icon: 'hammer' },
  { title: 'Memory', icon: 'brain.head.profile' },
  { title: 'Usage', icon: 'chart.bar' },
  { title: 'Projects', icon: 'folder', trailing: true },
  { title: 'Settings', icon: 'gear' },
] as const;

function relativeLabel(timestamp?: number): string | null {
  if (!timestamp) return null;
  const seconds = Math.max(0, Date.now() / 1000 - timestamp);
  if (seconds < 60) return 'now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export default function SessionsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const envHost = Boolean(process.env.EXPO_PUBLIC_HOST_URL);
  const [host, setHost] = useState<HostConfig | null>(null);
  const [hostDraft, setHostDraft] = useState('');
  const [tokenDraft, setTokenDraft] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ anchor: MenuAnchor; items: MenuItem[] } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState<'sessions' | 'bots'>('sessions');
  const [refreshing, setRefreshing] = useState(false);
  const [connection, setConnection] = useState<'connecting' | 'online' | 'offline'>('connecting');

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
    setConnection((current) => (current === 'offline' ? 'connecting' : current));
    try {
      const page = await listSessions(target);
      setSessions(page.sessions);
      cacheValue(sessionsCacheKey(target.baseURL, target.profile), page.sessions);
      setConnection('online');
    } catch (cause) {
      const cached = await readCached<SessionRow[]>(sessionsCacheKey(target.baseURL, target.profile));
      if (cached && cached.length > 0) setSessions(cached);
      setError(cause instanceof Error ? cause.message : 'Failed to load sessions');
      setConnection('offline');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (host) refresh(host);
  }, [host, refresh]);

  useFocusEffect(
    useCallback(() => {
      loadHost().then((current) => {
        if (current) {
          setHost(current);
          refresh(current);
        }
      });
    }, [refresh])
  );

  const pullToRefresh = useCallback(async () => {
    if (!host) return;
    setRefreshing(true);
    await refresh(host);
    setRefreshing(false);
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
      router.push({ pathname: '/chat/[id]', params: { id, title: String(row.title ?? '') } });
    },
    [router]
  );

  const mutateSession = useCallback((sessionID: string, changes: Partial<SessionRow>) => {
    setSessions((current) =>
      current.map((row) => (sessionIdentifier(row) === sessionID ? { ...row, ...changes } : row))
    );
  }, []);

  const projects = useMemo(() => {
    const names = sessions
      .map((row) =>
        typeof row.workspace === 'string' && row.workspace.length > 0
          ? row.workspace.split('/').filter(Boolean).pop() ?? null
          : null
      )
      .filter((name): name is string => Boolean(name));
    return Array.from(new Set(names)).sort();
  }, [sessions]);

  const visibleSessions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let rows = sessions;
    if (projectFilter) {
      rows = rows.filter(
        (row) =>
          typeof row.workspace === 'string' &&
          (row.workspace.split('/').filter(Boolean).pop() ?? '') === projectFilter
      );
    }
    if (!needle) return rows;
    return rows.filter((row) => String(row.title ?? '').toLowerCase().includes(needle));
  }, [projectFilter, search, sessions]);

  const renderSession = (row: SessionRow) => {
    const id = sessionIdentifier(row) ?? '';
    const title = String(row.title ?? 'Untitled session');
    const count = typeof row.message_count === 'number' ? `${row.message_count} messages` : null;
    const workspace = typeof row.workspace === 'string' && row.workspace.length > 0
      ? row.workspace.split('/').filter(Boolean).pop()
      : null;
    const meta = [count, workspace].filter(Boolean).join(' • ');
    const time = relativeLabel(typeof row.updated_at === 'number' ? row.updated_at : undefined);

    const unread = row.unread === true;
    const pinned = row.pinned === true;

    return (
      <Pressable
        key={id}
        onPress={() => openSession(row)}
        onLongPress={(event) => {
          const { pageX, pageY } = event.nativeEvent;
          setMenu({
            anchor: { x: pageX, y: pageY, width: 0, height: 0 },
            items: [
              {
                label: row.pinned === true ? 'Unpin' : 'Pin',
                icon: 'pin.fill',
                onPress: () => mutateSession(id, { pinned: row.pinned !== true }),
              },
              {
                label: row.unread === true ? 'Mark as read' : 'Mark as unread',
                icon: 'envelope',
                onPress: () => mutateSession(id, { unread: row.unread !== true }),
              },
              {
                label: 'Rename',
                icon: 'pencil',
                onPress: () =>
                  Alert.prompt('Rename session', undefined, (text) => {
                    const title = text.trim();
                    if (title) mutateSession(id, { title });
                  }),
              },
              {
                label: 'Delete',
                icon: 'trash',
                destructive: true,
                onPress: () =>
                  setSessions((current) => current.filter((item) => sessionIdentifier(item) !== id)),
              },
            ],
          });
        }}
        delayLongPress={280}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => [styles.sessionRow, pressed && { backgroundColor: theme.fill }]}
      >
        {unread ? <View style={[styles.unreadDot, { backgroundColor: theme.accent }]} /> : null}
        <View style={styles.sessionText}>
          <View style={styles.titleRow}>
            <Text numberOfLines={1} style={[styles.sessionTitle, { color: theme.text }]}>
              {title}
            </Text>
            {pinned ? <Icon name="pin.fill" size={11} color={theme.accent} /> : null}
          </View>
          {meta ? (
            <Text numberOfLines={1} style={[styles.sessionMeta, { color: theme.secondary }]}>
              {meta}
            </Text>
          ) : null}
        </View>
        {time ? <Text style={[styles.sessionTime, { color: theme.secondary }]}>{time}</Text> : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.canvas }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        {searchOpen ? null : (
        <View style={styles.dotSlot}>
          <DotShader
            size={66}
            tint={theme.accent}
            background={theme.canvas}
            interactive
            onTap={() => router.push('/voice')}
          />
        </View>
        )}

        <GlassSurface style={[styles.searchPill, searchOpen ? { flex: 1 } : null]}>
          <Pressable
            onPress={() => setSearchOpen((open) => !open)}
            accessibilityLabel="Search sessions"
            style={styles.searchButton}
          >
            <Icon name="magnifyingglass" size={20} color={searchOpen ? theme.secondary : theme.text} />
          </Pressable>
          {searchOpen ? (
            <TextInput
              value={search}
              onChangeText={setSearch}
              autoFocus
              placeholder="Search sessions"
              placeholderTextColor={theme.secondary}
              style={[styles.searchInput, { color: theme.text }]}
            />
          ) : null}

        </GlassSurface>

        <Pressable
          accessibilityLabel="Settings"
          accessibilityRole="button"
          hitSlop={14}
          onPressIn={() => setSettingsOpen(true)}
          onPress={() => setSettingsOpen(true)}
          style={[styles.avatar, { marginLeft: 8, marginRight: 0, zIndex: 100 }]}
        >
          <Text style={styles.avatarLabel}>N</Text>
        </Pressable>
      </View>

      {host ? (
        <View style={styles.connectionRow}>
          <View
            style={[
              styles.connectionDot,
              {
                backgroundColor:
                  connection === 'online' ? '#30D158' : connection === 'offline' ? '#FF453A' : theme.tertiary,
              },
            ]}
          />
          <Text style={[styles.connectionLabel, { color: theme.secondary }]} numberOfLines={1}>
            {connection === 'online'
              ? `Connected · ${host.baseURL.replace(/^https?:\/\//, '')}`
              : connection === 'offline'
                ? 'Offline · showing last sessions'
                : 'Connecting…'}
          </Text>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} tintColor={theme.secondary} />
        }
      >
        <View style={styles.utility}>
          {utilityLinks.map((link) => (
            <Pressable
              key={link.title}
              accessibilityRole="button"
              accessibilityLabel={link.title}
              style={({ pressed }) => [styles.utilityRow, pressed && { opacity: 0.5 }]}
              onPress={() => {
                if (link.title === 'Settings') {
                  setSettingsOpen(true);
                  return;
                }
                if (link.title !== 'Projects' || Platform.OS !== 'ios') return;
                const options = ['Cancel', 'All sessions', ...projects];
                ActionSheetIOS.showActionSheetWithOptions(
                  { options, cancelButtonIndex: 0 },
                  (index) => {
                    if (index === 0) return;
                    setProjectFilter(index === 1 ? null : options[index]);
                  }
                );
              }}
            >
              <View style={styles.utilityIcon}>
                <Icon name={link.icon} size={21} color={theme.text} />
              </View>
              <Text style={[styles.utilityLabel, { color: theme.text }]}>{link.title}</Text>
              {'trailing' in link && link.trailing ? (
                <Icon name="chevron.right" size={14} color={theme.tertiary} />
              ) : null}
            </Pressable>
          ))}
        </View>

        {envHost ? null : (
          <GlassSurface style={styles.connectCard}>
            <TextInput
              value={hostDraft}
              onChangeText={setHostDraft}
              placeholder="https://your-host.tailnet.ts.net"
              placeholderTextColor={theme.secondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={[styles.input, { color: theme.text, backgroundColor: theme.fill }]}
            />
            <TextInput
              value={tokenDraft}
              onChangeText={setTokenDraft}
              placeholder="Access token (optional)"
              placeholderTextColor={theme.secondary}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.fill }]}
            />
            <View style={styles.connectRow}>
              <Pressable onPress={connect} style={[styles.connectButton, { backgroundColor: theme.accent }]}>
                <Text style={[styles.connectLabel, { color: theme.onAccent }]}>Connect</Text>
              </Pressable>
              {host ? (
                <Pressable onPress={disconnect} style={styles.clearButton}>
                  <Text style={{ color: theme.secondary }}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
          </GlassSurface>
        )}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {tab === 'sessions' ? 'Sessions' : 'Bots'}
          </Text>
          {projectFilter ? (
            <Pressable
              onPress={() => setProjectFilter(null)}
              style={[styles.filterChip, { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.filterLabel, { color: theme.secondary }]}>{projectFilter}</Text>
              <Icon name="xmark" size={10} color={theme.secondary} />
            </Pressable>
          ) : null}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {tab === 'sessions' && loading && visibleSessions.length === 0 ? (
          <SessionListSkeleton
            color={theme.scheme === 'dark' ? 'rgba(235,235,245,0.14)' : 'rgba(60,60,67,0.14)'}
            background={theme.canvas}
          />
        ) : tab === 'bots' ? (
          <View style={styles.emptyRow}>
            <Icon name="person.crop.circle" size={20} color={theme.tertiary} />
            <Text style={[styles.emptyText, { color: theme.secondary }]}>No bots yet</Text>
          </View>
        ) : !loading && visibleSessions.length === 0 ? (
          <View style={styles.emptyRow}>
            <Icon name="text.bubble" size={20} color={theme.tertiary} />
            <Text style={[styles.emptyText, { color: theme.secondary }]}>
              {search ? 'No matching sessions' : 'No sessions yet'}
            </Text>
          </View>
        ) : (
          visibleSessions.map(renderSession)
        )}
      </ScrollView>

      <View
        pointerEvents="none"
        style={[
          styles.bottomScrim,
          { height: insets.bottom + 84, backgroundColor: theme.canvas },
        ]}
      />
      <View pointerEvents="box-none" style={[styles.bottomBar, { bottom: insets.bottom + 8 }]}>
        <GlassSurface style={styles.segmentedGlass}>
          <View style={styles.segmented}>
            <Pressable
              onPress={() => setTab('bots')}
              style={[styles.segment, tab === 'bots' && { backgroundColor: theme.raised }]}
              accessibilityLabel="Bots"
            >
              <Text style={[styles.segmentLabel, { color: theme.text }]}>Bots</Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('sessions')}
              style={[styles.segment, tab === 'sessions' && { backgroundColor: theme.raised }]}
              accessibilityLabel="Sessions"
            >
              <Text style={[styles.segmentLabel, { color: theme.text }]}>Sessions</Text>
            </Pressable>
          </View>
        </GlassSurface>
        <View style={styles.barIconSlot}>
          <Pressable
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: 'new' } })}
            accessibilityRole="button"
            accessibilityLabel="New chat"
          >
            <GlassSurface style={styles.composeGlass}>
              <Icon name="square.and.pencil" size={21} color={theme.text} />
            </GlassSurface>
          </Pressable>
        </View>
      </View>

      {settingsOpen ? (
        <View style={[styles.settingsOverlay, { top: insets.top, backgroundColor: theme.canvas }]}>
          <View style={styles.settingsHeader}>
            <Text style={[styles.settingsTitle, { color: theme.text }]}>Settings</Text>
            <Pressable
              onPressIn={() => setSettingsOpen(false)}
              onPress={() => setSettingsOpen(false)}
              hitSlop={12}
              accessibilityLabel="Close settings"
              style={styles.settingsDone}
            >
              <Text style={{ color: theme.accent, fontSize: 17, fontWeight: '600' }}>Done</Text>
            </Pressable>
          </View>
          <SettingsScreen />
        </View>
      ) : null}

      <ContextMenu
        visible={menu !== null}
        anchor={menu?.anchor ?? null}
        items={menu?.items ?? []}
        onClose={() => setMenu(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 2,
    paddingBottom: 12,
    gap: 16,
  },
  settingsOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, elevation: 1000 },
  settingsDone: { paddingHorizontal: 4, paddingVertical: 6 },
  settingsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  settingsTitle: { fontSize: 20, fontWeight: '700' },
  connectionRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 26, paddingTop: 2 },
  connectionDot: { width: 7, height: 7, borderRadius: 4 },
  connectionLabel: { fontSize: 12 },
  dotSlot: { width: 90, height: 66, justifyContent: 'center' },
  searchPill: {
    marginLeft: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  searchLabel: { flex: 1, fontSize: 15 },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchInput: { minWidth: 120, flex: 1, fontSize: 15, paddingVertical: 8, paddingRight: 6 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFD60A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  avatarLabel: { fontSize: 12, fontWeight: '600', color: '#000000' },
  scrollContent: { paddingBottom: 120 },
  utility: { paddingHorizontal: 24, gap: 2, paddingTop: 2 },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    minHeight: 44,
  },
  utilityIcon: { width: 28, alignItems: 'center' },
  utilityLabel: { fontSize: 17, fontWeight: '600', flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 24 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  filterLabel: { fontSize: 12, fontWeight: '500' },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 4,
  },
  sessionMenu: {},
  sessionRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 8,
    minHeight: 44,
    gap: 12,
  },
  sessionText: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  sessionTitle: { fontSize: 17, fontWeight: '600' },
  sessionMeta: { fontSize: 12 },
  sessionTime: { fontSize: 12, paddingTop: 2 },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  emptyText: { fontSize: 17 },
  connectCard: { marginHorizontal: 24, marginTop: 12, padding: 14, borderRadius: 20, gap: 10 },
  input: { borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15 },
  connectRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  connectButton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 22 },
  connectLabel: { fontSize: 15, fontWeight: '600' },
  clearButton: { paddingHorizontal: 14, paddingVertical: 8 },
  error: { color: '#FF453A', paddingHorizontal: 24, paddingTop: 8 },
  spinner: { paddingTop: 12 },
  bottomScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 5 },
  bottomBar: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  segmentedGlass: {
    position: 'absolute',
    left: '50%',
    marginLeft: -97,
    width: 194,
    height: 60,
    borderRadius: 30,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  barIconSlot: { alignItems: 'flex-end' },
  composeGlass: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  circleButton: { width: 56, height: 56, borderRadius: 28 },
  circleInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  barButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    gap: 2,
  },
  segment: {
    width: 88,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: { fontSize: 16, fontWeight: '500' },
});
