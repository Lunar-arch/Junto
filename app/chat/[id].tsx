import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from 'expo-audio';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DotShader } from '@/components/DotShader';
import { FadeInImage } from '@/components/FadeInImage';
import { Icon } from '@/components/Icon';
import { ChatTranscriptSkeleton } from '@/components/Skeleton';
import { MenuView } from '@expo/ui/community/menu';
import type { MenuAction } from '@expo/ui/community/menu';
import { NativeMenuOverlay } from '@/components/NativeMenuOverlay';
import { NativeMenuButton } from '@/components/NativeMenuButton';
import { Markdown } from '@/components/Markdown';
import {
  ApprovalCard,
  ClarificationCard,
  ReasoningRow,
  ToolCallsGroup,
  type ApprovalContent,
  type ClarificationContent,
  type ToolCall,
} from '@/components/TranscriptCards';
import { GlassSurface } from '@/glass/GlassSurface';
import { HermesGateway } from '@/networking/gateway';
import type { HostConfig } from '@/networking/host';
import { synthesizeSpeech, transcribeAudio } from '@/networking/audio';
import { imageReference, uploadImage } from '@/networking/uploads';
import { getSessionMessages } from '@/networking/rest';
import { cacheValue, readCached, transcriptCacheKey } from '@/storage/cache';
import { loadHost } from '@/storage/secure';
import { useTheme } from '@/theme/tokens';

type TranscriptMessage = {
  id: string;
  role: string;
  text: string;
  reasoning?: string;
  tools?: ToolCall[];
  approval?: ApprovalContent;
  clarification?: ClarificationContent;
  images?: string[];
};

const SLASH_COMMANDS = [
  { name: 'new', description: 'Start a new session' },
  { name: 'clear', description: 'Clear the transcript' },
  { name: 'model', description: 'Switch model' },
  { name: 'workspace', description: 'Change workspace' },
  { name: 'reasoning', description: 'Set reasoning effort' },
  { name: 'stop', description: 'Stop the current turn' },
  { name: 'retry', description: 'Retry the last turn' },
  { name: 'compress', description: 'Compress context' },
  { name: 'branch', description: 'Fork this session' },
  { name: 'status', description: 'Show session status' },
];

function decodeMessage(raw: unknown, index: number): TranscriptMessage {
  if (typeof raw !== 'object' || raw === null) {
    return { id: String(index), role: 'unknown', text: String(raw) };
  }
  const row = raw as Record<string, unknown>;
  const role = typeof row.role === 'string' ? row.role : 'assistant';
  const content = row.content ?? row.text ?? '';
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  const id = typeof row.message_id === 'string' ? row.message_id : String(index);
  const reasoning = typeof row.reasoning === 'string' ? row.reasoning : undefined;
  const tools = Array.isArray(row.tool_calls)
    ? row.tool_calls
        .filter((tool): tool is Record<string, unknown> => typeof tool === 'object' && tool !== null)
        .map((tool) => ({
          name: String(tool.name ?? tool.tool ?? 'tool'),
          status: typeof tool.status === 'string' ? tool.status : undefined,
        }))
    : undefined;
  const approval =
    typeof row.approval === 'object' && row.approval !== null
      ? {
          description: String((row.approval as Record<string, unknown>).description ?? ''),
          command:
            typeof (row.approval as Record<string, unknown>).command === 'string'
              ? String((row.approval as Record<string, unknown>).command)
              : undefined,
          scope:
            typeof (row.approval as Record<string, unknown>).scope === 'string'
              ? String((row.approval as Record<string, unknown>).scope)
              : undefined,
        }
      : undefined;
  const clarification =
    typeof row.clarification === 'object' && row.clarification !== null
      ? {
          question: String((row.clarification as Record<string, unknown>).question ?? ''),
          options: Array.isArray((row.clarification as Record<string, unknown>).options)
            ? ((row.clarification as Record<string, unknown>).options as unknown[]).map(String)
            : [],
        }
      : undefined;
  return { id, role, text, reasoning, tools, approval, clarification };
}

const imagePattern = /!\[[^\]]*\]\((https?:[^)]+)\)/;

export default function ChatScreen() {
  const { id, title, focus } = useLocalSearchParams<{ id: string; title?: string; focus?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const [host, setHost] = useState<HostConfig | null>(null);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(id !== 'new');
  const [error, setError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [liveTurn, setLiveTurn] = useState<TranscriptMessage | null>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || liveTurn !== null;
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [attachments, setAttachments] = useState<{ uri: string; name: string }[]>([]);
  const [model, setModel] = useState('Hermes 4');
  const [workspace, setWorkspace] = useState('junto');
  const [profile, setProfile] = useState('default');
  const [branch, setBranch] = useState('main');
  const [uploading, setUploading] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer();
  const [speaking, setSpeaking] = useState(false);
  const slashQuery = draft.startsWith('/') && !draft.includes(' ') ? draft.slice(1).toLowerCase() : null;
  const slashMatches = slashQuery === null
    ? []
    : SLASH_COMMANDS.filter((command) => command.name.startsWith(slashQuery)).slice(0, 5);
  const liveRef = useRef<TranscriptMessage | null>(null);
  const listRef = useRef<FlatList<TranscriptMessage>>(null);
  const [showSkeleton, setShowSkeleton] = useState(id !== 'new');
  const skeletonOpacity = useRef(new Animated.Value(1)).current;
  const contentOpacity = useRef(new Animated.Value(id === 'new' ? 1 : 0)).current;

  const gateway = useMemo(() => (host ? new HermesGateway(host) : null), [host]);

  useEffect(() => {
    if (!gateway || !id || id === 'new') return;
    let active = true;
    let unsubscribe: (() => void) | null = null;

    const updateLive = (next: TranscriptMessage | null) => {
      liveRef.current = next;
      setLiveTurn(next);
    };

    const handleEvent = (params: Record<string, unknown>) => {
      if (!active) return;
      const type = String(params.type ?? '');
      const payload = (params.payload ?? {}) as Record<string, unknown>;
      const session = params.session_id ?? payload.session_id;
      if (typeof session === 'string' && session !== id) return;

      if (type === 'message.delta') {
        const chunk = typeof payload.text === 'string' ? payload.text : '';
        if (!chunk) return;
        const current = liveRef.current ?? { id: 'live', role: 'assistant', text: '' };
        updateLive({ ...current, text: current.text + chunk });
      } else if (type === 'reasoning.delta') {
        const chunk = typeof payload.text === 'string' ? payload.text : '';
        if (!chunk) return;
        const current = liveRef.current ?? { id: 'live', role: 'assistant', text: '' };
        updateLive({ ...current, reasoning: (current.reasoning ?? '') + chunk });
      } else if (type === 'tool.start' || type === 'tool.complete') {
        const name = String(payload.name ?? payload.tool ?? 'tool');
        const status = type === 'tool.complete'
          ? String(payload.status ?? (payload.failed === true ? 'failed' : 'done'))
          : 'running';
        const current = liveRef.current ?? { id: 'live', role: 'assistant', text: '' };
        const tools = [...(current.tools ?? [])];
        const index = tools.findIndex((tool) => tool.name === name && tool.status === 'running');
        if (index >= 0) tools[index] = { name, status };
        else tools.push({ name, status });
        updateLive({ ...current, tools });
      } else if (type === 'message.complete') {
        const done = liveRef.current;
        if (done && (done.text.trim().length > 0 || (done.tools?.length ?? 0) > 0)) {
          setMessages((current) => [...current, { ...done, id: `live-${Date.now()}` }]);
        }
        updateLive(null);
      }
    };

    gateway
      .connect()
      .then(() => {
        if (!active) return;
        unsubscribe = gateway.subscribe(handleEvent);
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [gateway, id]);

  useEffect(() => {
    loadHost().then((value) => {
      setHost(value);
      if (value?.profile) setProfile(value.profile);
    });
    SecureStore.getItemAsync('junto.defaultModel').then((value) => {
      if (value) setModel(value);
    });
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
        if (cancelled) return;
        const decoded = rows.map(decodeMessage);
        setMessages(decoded);
        cacheValue(transcriptCacheKey(host.baseURL, id), decoded);
      })
      .catch(async (cause) => {
        if (cancelled) return;
        const cached = await readCached<TranscriptMessage[]>(transcriptCacheKey(host.baseURL, id));
        if (cached && cached.length > 0) {
          setMessages(cached);
          setError('Offline · showing the cached transcript');
        } else {
          setError(cause instanceof Error ? cause.message : 'Failed to load');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [host, id]);

  useEffect(() => {
    if (loading) return;
    if (!showSkeleton) {
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
      return;
    }
    Animated.parallel([
      Animated.timing(skeletonOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => setShowSkeleton(false));
  }, [contentOpacity, loading, showSkeleton, skeletonOpacity]);

  const submitText = useCallback(
    async (text: string) => {
      const value = text.trim();
      if (!value || !gateway || !id) return;
      try {
        await gateway.connect();
        let sessionID = id;
        if (sessionID === 'new') {
          const created = (await gateway.call('session.create', {
            profile: host?.profile ?? 'default',
            source: 'junto',
            follow_profile_config: true,
          })) as Record<string, unknown> | null;
          const session = (created?.session ?? created) as Record<string, unknown> | undefined;
          const resolved =
            (typeof session?.session_id === 'string' && session.session_id) ||
            (typeof session?.id === 'string' && session.id) ||
            (typeof created?.session_id === 'string' && created.session_id) ||
            '';
          if (!resolved) throw new Error('Could not start a new session');
          sessionID = resolved;
          router.replace({
            pathname: '/chat/[id]',
            params: { id: resolved, title: String(session?.title ?? 'New chat') },
          });
        }
        await gateway.call('prompt.submit', {
          session_id: sessionID,
          profile: profile === 'default' ? (host?.profile ?? null) : profile,
          text: value,
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Send failed');
      }
    },
    [gateway, host?.profile, id, profile, router]
  );

  const pickImages = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library permission denied');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 4,
      quality: 0.85,
    });
    if (result.canceled) return;
    setAttachments((current) => [
      ...current,
      ...result.assets.map((asset, index) => ({
        uri: asset.uri,
        name: asset.fileName ?? `image-${Date.now()}-${index}.jpg`,
      })),
    ].slice(0, 4));
  }, []);

  const pickFromCamera = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('Camera permission denied');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (result.canceled) return;
    setAttachments((current) => [
      ...current,
      ...result.assets.map((asset, index) => ({
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}-${index}.jpg`,
      })),
    ].slice(0, 4));
  }, []);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text && attachments.length === 0) return;
    if (!host) return;
    setDraft('');
    setSending(true);
    setUploading(attachments.length > 0);
    try {
      let prompt = text;
      if (attachments.length > 0) {
        const references: string[] = [];
        for (const attachment of attachments) {
          const uploaded = await uploadImage(host, attachment.uri, attachment.name);
          references.push(imageReference(uploaded.path));
        }
        prompt = [text, ...references].filter(Boolean).join('\n\n');
      }
      const imageURIs = attachments.map((attachment) => attachment.uri);
      setAttachments([]);
      setMessages((current) => [
        ...current,
        { id: `local-${Date.now()}`, role: 'user', text, images: imageURIs },
      ]);
      await submitText(prompt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send attachments');
    } finally {
      setUploading(false);
      setSending(false);
    }
  }, [attachments, draft, host, submitText]);

  const modelActions: MenuAction[] = ['Hermes 4', 'Hermes 4 Turbo', 'GPT-5', 'Claude Sonnet'].map((option) => ({
    id: option,
    title: option,
    state: option === model ? 'on' : 'off',
  }));

  const voiceActions: MenuAction[] = [
    { id: 'note', title: 'Record voice note', image: 'mic.fill' },
    { id: 'transcribe', title: 'Transcribe', image: 'microphone' },
    { id: 'mode', title: 'Voice mode', image: 'waveform' },
  ];

  const assistantActions = useCallback(
    (message: TranscriptMessage): MenuAction[] => [
      { id: 'copy', title: 'Copy', image: 'doc.on.doc' },
      { id: 'listen', title: 'Listen', image: 'speaker.wave.2' },
      { id: 'regenerate', title: 'Regenerate', image: 'arrow.clockwise' },
    ],
    []
  );

  const onAssistantAction = useCallback(
    (message: TranscriptMessage, id: string) => {
      if (id === 'copy') Clipboard.setStringAsync(message.text);
      if (id === 'listen' && host) {
        synthesizeSpeech(host, message.text)
          .then((uri) => {
            player.replace({ uri });
            player.play();
            setSpeaking(true);
          })
          .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not read this message'));
      }
      if (id === 'regenerate') {
        const position = messages.findIndex((item) => item.id === message.id);
        const prior = messages.slice(0, position).reverse().find((item) => item.role === 'user');
        if (prior) submitText(prior.text);
      }
    },
    [host, messages, player, submitText]
  );

  const toggleDictation = useCallback(async () => {
    if (!host) return;
    if (recording) {
      setRecording(false);
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const uri = recorder.uri;
        if (!uri) throw new Error('No recording found');
        setTranscribing(true);
        const text = await transcribeAudio(host, uri);
        setDraft((current) => (current ? `${current} ${text}` : text));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Transcription failed');
      } finally {
        setTranscribing(false);
      }
      return;
    }
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission denied');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start recording');
    }
  }, [host, recorder, recording]);

  const onVoiceAction = useCallback(
    (action: string) => {
      if (action === 'transcribe') toggleDictation().catch(() => {});
      if (action === 'mode') router.push({ pathname: '/voice', params: { id, title: title ?? '' } });
    },
    [id, router, title, toggleDictation]
  );

  const retry = useCallback(
    async (message: TranscriptMessage) => {
      setRetryingId(message.id);
      await submitText(message.text);
      setRetryingId(null);
    },
    [submitText]
  );

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [messages.length, liveTurn?.text.length]);

  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const bubbleWidth = Math.min(windowWidth * 0.82, 340);
  useEffect(() => {
    if (focus === '1') setComposerFocused(true);
  }, [focus]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const composerExpanded = composerFocused || draft.length > 0 || attachments.length > 0 || recording || transcribing;

  const skeletonColor =
    theme.scheme === 'dark' ? 'rgba(235,235,245,0.14)' : 'rgba(60,60,67,0.14)';

  return (
    <>
      <Stack.Screen options={{ title: title ?? (id === 'new' ? 'New chat' : 'Chat') }} />
      <SafeAreaView style={[styles.screen, { backgroundColor: theme.canvas }]} edges={['bottom']}>
        <View style={{ flex: 1 }}>
        <Animated.View style={{ flex: 1, opacity: contentOpacity }}>
          <FlatList
            ref={listRef}
            data={liveTurn ? [...messages, liveTurn] : messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              error ? (
                <Text
                  style={[
                    styles.error,
                    error.startsWith('Offline') ? { color: theme.secondary } : null,
                  ]}
                >
                  {error}
                </Text>
              ) : undefined
            }
            keyboardDismissMode="interactive"
            scrollEventThrottle={32}
            onScroll={(event) => {
              const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
              const distance = contentSize.height - (contentOffset.y + layoutMeasurement.height);
              setShowScrollButton(distance > 120);
            }}
            renderItem={({ item }) => {
              const isUser = item.role === 'user';
              if (isUser) {
                const isRetrying = retryingId === item.id;
                return (
                  <View style={styles.userRow}>
                    <MenuView
                      style={{ width: bubbleWidth, alignSelf: 'flex-end' }}
                      shouldOpenOnLongPress
                      actions={[
                        { id: 'copy', title: 'Copy', image: 'doc.on.doc' },
                        { id: 'retry', title: 'Retry', image: 'arrow.clockwise' },
                        { id: 'edit', title: 'Edit in composer', image: 'pencil' },
                      ]}
                      onPressAction={({ nativeEvent }) => {
                        if (nativeEvent.event === 'copy') Clipboard.setStringAsync(item.text);
                        if (nativeEvent.event === 'retry') retry(item);
                        if (nativeEvent.event === 'edit') setDraft(item.text);
                      }}
                    >
                    <View style={[styles.userBubble, { backgroundColor: theme.userBubble, width: bubbleWidth }]}>
                      {item.text ? (
                        <Text style={[styles.userText, { color: theme.text }]}>{item.text}</Text>
                      ) : null}
                      {item.images && item.images.length > 0 ? (
                        <View style={styles.bubbleImages}>
                          {item.images.map((uri) => (
                            <Image key={uri} source={{ uri }} style={styles.bubbleImage} />
                          ))}
                        </View>
                      ) : null}
                    </View>
                    </MenuView>
                    <Pressable
                      onPress={() => retry(item)}
                      disabled={isRetrying}
                      accessibilityLabel="Retry message"
                      style={styles.retryRow}
                    >
                      {isRetrying ? (
                        <ActivityIndicator size="small" color={theme.secondary} />
                      ) : (
                        <Icon name="arrow.clockwise" size={12} color={theme.secondary} />
                      )}
                      <Text style={[styles.retryLabel, { color: theme.secondary }]}>Retry</Text>
                    </Pressable>
                  </View>
                );
              }

              const match = item.text.match(imagePattern);
              const body = match ? item.text.replace(match[0], '').trim() : item.text;

              return (
                <MenuView
                  style={{ width: windowWidth - 32 }}
                  shouldOpenOnLongPress
                  actions={assistantActions(item)}
                  onPressAction={({ nativeEvent }) => onAssistantAction(item, nativeEvent.event)}
                >
                <View style={[styles.agentTurn, { width: windowWidth - 32 }]}>
                  {item.reasoning ? <ReasoningRow text={item.reasoning} theme={theme} /> : null}
                  {item.tools && item.tools.length > 0 ? (
                    <ToolCallsGroup tools={item.tools} theme={theme} />
                  ) : null}
                  {body.length > 0 ? <Markdown text={body} theme={theme} /> : null}
                  {item.approval ? <ApprovalCard approval={item.approval} theme={theme} /> : null}
                  {match ? (
                    <FadeInImage
                      uri={match[1]}
                      width={280}
                      height={170}
                      radius={14}
                      accent={theme.accent}
                      placeholderColor={skeletonColor}
                      style={{ marginTop: 8 }}
                    />
                  ) : null}
                  {item.clarification ? (
                    <ClarificationCard clarification={item.clarification} theme={theme} />
                  ) : null}
                </View>
                </MenuView>
              );
            }}
          />
        </Animated.View>

        {showSkeleton ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.canvas, opacity: skeletonOpacity },
            ]}
          >
            <ChatTranscriptSkeleton color={skeletonColor} />
          </Animated.View>
        ) : null}

        <View style={styles.dotHeader} pointerEvents="box-none">
          <DotShader
            size={66}
            tint={theme.accent}
            background={theme.canvas}
            interactive
          />
          <Pressable
            style={[StyleSheet.absoluteFill, { zIndex: 5 }]}
            accessibilityLabel="Voice mode"
            onPress={() => router.push({ pathname: '/voice', params: { id, title: title ?? '' } })}
          />
        </View>

        {speaking ? (
          <Pressable
            onPress={() => {
              player.pause();
              setSpeaking(false);
            }}
            style={[styles.speakingPill, { backgroundColor: theme.surface }]}
          >
            <Icon name="speaker.wave.2" size={14} color={theme.accent} />
            <Text style={[styles.speakingLabel, { color: theme.text }]}>Speaking · tap to stop</Text>
          </Pressable>
        ) : null}

        {showScrollButton ? (
          <Pressable
            onPress={() => listRef.current?.scrollToEnd({ animated: true })}
            accessibilityLabel="Scroll to latest"
            style={[styles.scrollButton, { backgroundColor: theme.surface }]}
          >
            <Icon name="chevron.down" size={16} color={theme.text} />
          </Pressable>
        ) : null}

        {composerExpanded ? null : (
        <View style={styles.controls}>
          <NativeMenuButton
            style={styles.controlChip}
            actions={['junto', 'hermes', 'archimedes', 'sprout'].map((option) => ({
              id: option,
              title: option,
              state: option === workspace ? 'on' : 'off',
            }))}
            onAction={(action) => setWorkspace(action)}
          >
            <Icon name="folder" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>{workspace}</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </NativeMenuButton>
          <NativeMenuButton
            style={styles.controlChip}
            actions={['main', 'custom/transcript-parts', 'feat/native-voice'].map((option) => ({
              id: option,
              title: option,
              state: option === branch ? 'on' : 'off',
            }))}
            onAction={(action) => setBranch(action)}
          >
            <Icon name="arrow.triangle.branch" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>{branch}</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </NativeMenuButton>
          <NativeMenuButton
            style={styles.controlChip}
            actions={['default', 'archimedes', 'junto', 'hermes'].map((option) => ({
              id: option,
              title: option,
              state: option === profile ? 'on' : 'off',
            }))}
            onAction={(action) => setProfile(action)}
          >
            <Icon name="person.crop.circle" size={15} color={theme.secondary} />
            <Text style={[styles.controlLabel, { color: theme.secondary }]}>{profile}</Text>
            <Icon name="chevron.down" size={10} color={theme.secondary} />
          </NativeMenuButton>
        </View>
        )}

        {slashMatches.length > 0 ? (
          <View style={[styles.slashPanel, { backgroundColor: theme.surface }]}>
            {slashMatches.map((command) => (
              <Pressable
                key={command.name}
                onPress={() => setDraft(`/${command.name} `)}
                style={styles.slashRow}
              >
                <Text style={[styles.slashName, { color: theme.text }]}>/{command.name}</Text>
                <Text style={[styles.slashDescription, { color: theme.secondary }]} numberOfLines={1}>
                  {command.description}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {attachments.length > 0 ? (
          <View style={styles.attachmentStrip}>
            {attachments.map((attachment) => (
              <View key={attachment.uri} style={styles.attachmentThumb}>
                <Image source={{ uri: attachment.uri }} style={styles.attachmentImage} />
                <Pressable
                  onPress={() =>
                    setAttachments((current) => current.filter((item) => item.uri !== attachment.uri))
                  }
                  style={styles.attachmentRemove}
                  accessibilityLabel="Remove attachment"
                >
                  <Icon name="xmark" size={10} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View
          style={[
            styles.composerArea,
            { marginBottom: keyboardHeight > 0 ? Math.max(0, keyboardHeight - insets.bottom + 8) : 0 },
          ]}
        >
          {composerExpanded && attachments.length > 0 ? (
            <View style={styles.attachmentStrip}>
              {attachments.map((attachment) => (
                <View key={attachment.uri} style={styles.attachmentThumb}>
                  <Image source={{ uri: attachment.uri }} style={styles.attachmentImage} />
                  <Pressable
                    onPress={() =>
                      setAttachments((current) => current.filter((item) => item.uri !== attachment.uri))
                    }
                    style={styles.attachmentRemove}
                    accessibilityLabel="Remove attachment"
                  >
                    <Icon name="xmark" size={10} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <View style={[composerExpanded ? styles.inputShell : styles.collapsedComposer, { backgroundColor: theme.surface, borderColor: theme.separator }]}>
            <View style={styles.composerRow}>
              {composerExpanded ? null : (
                <MenuView
                  style={styles.collapsedToolCircle}
                  actions={[
                    { id: 'library', title: 'Photo Library', image: 'photo' },
                    { id: 'camera', title: 'Camera', image: 'camera' },
                  ]}
                  onPressAction={({ nativeEvent }) => {
                    if (nativeEvent.event === 'library') pickImages();
                    if (nativeEvent.event === 'camera') pickFromCamera();
                  }}
                >
                  <View style={[styles.collapsedToolCircle, { backgroundColor: theme.fill }]}>
                    <Icon name="plus" size={20} color={theme.text} />
                  </View>
                </MenuView>
              )}

              <TextInput
                value={draft}
                onChangeText={setDraft}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => { if (!draft.trim() && attachments.length === 0) setComposerFocused(false); }}
                placeholder="Message"
                placeholderTextColor={theme.secondary}
                style={[styles.composerInput, { color: theme.text }]}
                multiline
                autoFocus={focus === '1'}
              />

              {composerExpanded ? null : (
                <View style={styles.trailingControls}>
                  <NativeMenuButton
                    style={styles.modelChipWrap}
                    actions={modelActions}
                    onAction={(action) => setModel(action)}
                  >
                    <View style={styles.modelChip}>
                      <Icon name="cpu" size={16} color={theme.secondary} />
                      <Icon name="chevron.down" size={9} color={theme.secondary} />
                    </View>
                  </NativeMenuButton>

                  <NativeMenuButton
                    style={styles.toolButtonWrap}
                    actions={voiceActions}
                    onAction={(action) => onVoiceAction(action)}
                  >
                    <View style={styles.toolButton}>
                      {recording ? (
                        <View style={styles.recordingDot} />
                      ) : (
                        <Icon name="mic.fill" size={17} color={theme.text} />
                      )}
                    </View>
                  </NativeMenuButton>

                  <Pressable
                    onPress={async () => {
                      if (!busy) {
                        send();
                        return;
                      }
                      if (!gateway || !host) return;
                      try {
                        await gateway.call('session.interrupt', {
                          session_id: id,
                          profile: host.profile ?? null,
                        });
                      } catch {
                        // The turn may already be finished.
                      }
                      setSending(false);
                      setLiveTurn(null);
                      liveRef.current = null;
                    }}
                    style={[styles.collapsedSend, { backgroundColor: theme.accent }]}
                    accessibilityLabel={busy ? 'Stop' : 'Send'}
                  >
                    {busy ? (
                      <Icon name="stop.fill" size={14} color={theme.onAccent} weight="bold" />
                    ) : (
                      <Icon name="arrow.up" size={18} color={theme.onAccent} weight="bold" />
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          </View>

          {composerExpanded ? (
            <View style={styles.composerToolbar}>
              <MenuView
                style={styles.toolCircle}
                actions={[
                  { id: 'library', title: 'Photo Library', image: 'photo' },
                  { id: 'camera', title: 'Camera', image: 'camera' },
                ]}
                onPressAction={({ nativeEvent }) => {
                  if (nativeEvent.event === 'library') pickImages();
                  if (nativeEvent.event === 'camera') pickFromCamera();
                }}
              >
                <View style={[styles.toolCircle, { backgroundColor: theme.fill }]}>
                  <Icon name="plus" size={18} color={theme.text} />
                </View>
              </MenuView>

              <NativeMenuButton
                style={styles.modelNameWrap}
                actions={modelActions}
                onAction={(action) => setModel(action)}
              >
                <View style={styles.modelNameRow}>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[styles.modelLabel, { color: theme.secondary, flexShrink: 1 }]}
                  >
                    {model}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Icon name="chevron.down" size={9} color={theme.secondary} />
                </View>
              </NativeMenuButton>

              <MenuView
                style={styles.toolButton}
                actions={voiceActions}
                onPressAction={({ nativeEvent }) => onVoiceAction(nativeEvent.event)}
              >
                <View style={styles.toolButton}>
                  {recording ? (
                    <View style={styles.recordingDot} />
                  ) : transcribing ? (
                    <ActivityIndicator size="small" color={theme.secondary} />
                  ) : (
                    <Icon name="mic.fill" size={18} color={theme.text} />
                  )}
                </View>
              </MenuView>

              <Pressable
                onPress={async () => {
                  if (!busy) {
                    send();
                    return;
                  }
                  if (!gateway || !host) return;
                  try {
                    await gateway.call('session.interrupt', {
                      session_id: id,
                      profile: host.profile ?? null,
                    });
                  } catch {
                    // The turn may already be finished.
                  }
                  setSending(false);
                  setLiveTurn(null);
                  liveRef.current = null;
                }}
                style={[styles.sendButton, { backgroundColor: theme.accent }]}
                accessibilityLabel={busy ? 'Stop' : 'Send'}
              >
                {busy ? (
                  <Icon name="stop.fill" size={14} color={theme.onAccent} weight="bold" />
                ) : (
                  <Icon name="arrow.up" size={16} color={theme.onAccent} weight="bold" />
                )}
              </Pressable>
            </View>
          ) : null}
        </View>

        </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  error: { color: '#FF453A', paddingHorizontal: 4, paddingBottom: 6 },
  list: { paddingHorizontal: 16, paddingTop: 74, paddingBottom: 18, gap: 14 },
  userRow: { alignItems: 'flex-end', gap: 4 },
  userMenu: { maxWidth: '82%' },
  agentMenu: { width: '100%' },
  userBubble: {
    maxWidth: '82%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  userText: { fontSize: 17, lineHeight: 22 },
  retryRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  retryLabel: { fontSize: 12 },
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
  speakingPill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 118,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
  },
  speakingLabel: { fontSize: 13, fontWeight: '500' },
  scrollButton: {
    position: 'absolute',
    right: 18,
    bottom: 128,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  slashPanel: { marginHorizontal: 12, marginBottom: 6, borderRadius: 14, padding: 6 },
  slashRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8 },
  slashName: { fontSize: 15, fontWeight: '600', width: 92 },
  slashDescription: { fontSize: 13, flex: 1 },
  composerArea: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10, gap: 8 },
  collapsedComposer: { width: '100%', borderRadius: 30, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 5, paddingVertical: 5 },
  composerRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  collapsedToolCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  collapsedSend: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  inputShell: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 9, minHeight: 44, justifyContent: 'center' },
  composerInput: { flex: 1, fontSize: 17, lineHeight: 22, maxHeight: 132, paddingVertical: 0 },
  composerInputCollapsed: { paddingVertical: 0 },
  composerInputExpanded: { maxHeight: 132, minHeight: 38, paddingTop: 8, paddingBottom: 8, textAlignVertical: 'center' },
  composerToolbar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4, paddingBottom: 2 },
  toolCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  toolButton: { width: 44, flexGrow: 0, height: 44, alignItems: 'center', justifyContent: 'center' },
  trailingControls: { flexDirection: 'row', alignItems: 'center', gap: 6, flexGrow: 0 },
  modelNameWrap: { flex: 1, height: 44, justifyContent: 'center' },
  modelNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  modelChipWrap: { width: 46, height: 44, justifyContent: 'center', flexGrow: 0 },
  toolButtonWrap: { width: 44, height: 44, justifyContent: 'center', flexGrow: 0 },
  modelChip: { width: 46, flexGrow: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 44 },
  modelLabel: { fontSize: 15, fontWeight: '500' },
  attachmentStrip: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  attachmentThumb: { width: 54, height: 54, borderRadius: 12, overflow: 'hidden' },
  attachmentImage: { width: '100%', height: '100%' },
  attachmentRemove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleImages: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  bubbleImage: { width: 132, height: 96, borderRadius: 10 },
  recordingDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FF453A' },
  composerIcon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1, width: 36, height: 32 },
  sendButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
