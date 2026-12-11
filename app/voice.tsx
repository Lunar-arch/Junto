import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from 'expo-audio';

import { DotShader } from '@/components/DotShader';
import { Icon } from '@/components/Icon';
import { GlassSurface } from '@/glass/GlassSurface';
import { synthesizeSpeech, transcribeAudio } from '@/networking/audio';
import { HermesGateway } from '@/networking/gateway';
import type { HostConfig } from '@/networking/host';
import { loadHost } from '@/storage/secure';
import { radii } from '@/theme/tokens';

type Line = { isUser: boolean; text: string };
type Status = 'idle' | 'listening' | 'thinking' | 'speaking';

const routes = ['Server', 'On-device'] as const;
const speeds = [0.9, 1.0, 1.1, 1.2] as const;

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; title?: string }>();
  const [host, setHost] = useState<HostConfig | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const docked = lines.length >= 2;
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [routeIndex, setRouteIndex] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [serverNotice, setServerNotice] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer();
  const gateway = useMemo(() => (host ? new HermesGateway(host) : null), [host]);
  const replyRef = useRef('');
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    loadHost().then(setHost);
    return () => {
      unsubscribeRef.current?.();
      player.pause();
    };
  }, [player]);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', (update) => {
      if (update.didJustFinish) setStatus('idle');
    });
    return () => subscription.remove();
  }, [player]);

  const speak = useCallback(async (text: string) => {
      if (!host || !text.trim()) {
        setStatus('idle');
        return;
      }
      try {
        const uri = await synthesizeSpeech(host, text);
        player.replace({ uri });
        player.playbackRate = speeds[speedIndex];
        player.play();
        setStatus('speaking');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not speak the reply');
        setStatus('idle');
      }
    },
    [host, player, speedIndex]
  );

  const startListening = useCallback(async () => {
    if (muted) return;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission denied');
      setError(null);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setStatus('listening');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start recording');
      setStatus('idle');
    }
  }, [muted, recorder]);

  const finishListening = useCallback(async () => {
    if (!gateway) return;
    setStatus('thinking');
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri) throw new Error('No recording found');
      const text = await transcribeAudio(host!, uri);
      setLines((current) => [...current, { isUser: true, text }]);

      let sessionID = typeof params.id === 'string' && params.id !== 'new' ? params.id : '';
      await gateway.connect();
      if (!sessionID) {
        const created = (await gateway.call('session.create', {
          profile: host?.profile ?? 'default',
          source: 'junto',
          follow_profile_config: true,
        })) as Record<string, unknown> | null;
        const session = (created?.session ?? created) as Record<string, unknown> | undefined;
        sessionID =
          (typeof session?.session_id === 'string' && session.session_id) ||
          (typeof session?.id === 'string' && session.id) ||
          (typeof created?.session_id === 'string' && created.session_id) ||
          '';
        if (!sessionID) throw new Error('Could not start a session');
      }

      replyRef.current = '';
      const currentSession = sessionID;
      unsubscribeRef.current?.();
      unsubscribeRef.current = gateway.subscribe(
        (event: Record<string, unknown>) => {
          const type = String(event.type ?? '');
          const payload = (event.payload ?? {}) as Record<string, unknown>;
          const session = event.session_id ?? payload.session_id;
          if (typeof session === 'string' && session !== currentSession) return;
          if (type === 'message.delta') {
            const chunk = typeof payload.text === 'string' ? payload.text : '';
            if (chunk) replyRef.current += chunk;
          } else if (type === 'message.complete') {
            const reply = replyRef.current.trim();
            if (reply) {
              setLines((current) => [...current, { isUser: false, text: reply }]);
              speak(reply);
            } else {
              setStatus('idle');
            }
            unsubscribeRef.current?.();
            unsubscribeRef.current = null;
          }
        }
      );

      await gateway.call('prompt.submit', {
        session_id: currentSession,
        profile: host?.profile ?? null,
        text,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Voice turn failed');
      setStatus('idle');
    }
  }, [gateway, host, params.id, recorder, speak]);

  const toggleListening = useCallback(() => {
    if (status === 'listening') finishListening();
    else if (status === 'idle') startListening();
    else if (status === 'speaking') {
      player.pause();
      setStatus('idle');
    }
  }, [finishListening, player, startListening, status]);

  const statusLabel =
    status === 'listening'
      ? 'Listening…'
      : status === 'thinking'
        ? 'Thinking…'
        : status === 'speaking'
          ? 'Speaking…'
          : host
            ? 'Tap the dot to talk'
            : 'Connect a host first';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Pressable
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
        style={[styles.close, { top: insets.top + 8, zIndex: 20 }]}
        accessibilityLabel="Close voice mode"
      >
        <GlassSurface style={styles.closeGlass}>
          <Icon name="xmark" size={17} color="#FFFFFF" weight="semibold" />
        </GlassSurface>
      </Pressable>

      <Pressable
        style={[styles.stage, docked ? styles.stageDocked : null]}
        onPress={toggleListening}
        accessibilityLabel="Talk to Junto"
      >
        <DotShader size={docked ? 96 : 260} tint="#0A84FF" background="#000000" interactive />
        <Text style={styles.status}>
          {status === 'thinking' ? <ActivityIndicator size="small" color="rgba(255,255,255,0.6)" /> : null}
          {status === 'thinking' ? ' ' : ''}
          {statusLabel}
        </Text>
      </Pressable>

      <View style={[styles.transcript, docked ? styles.transcriptDocked : null]}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {lines.slice(docked ? -6 : -4).map((line, index) => (
          <Text key={index} style={[styles.line, line.isUser ? styles.userLine : styles.agentLine]}>
            {line.text}
          </Text>
        ))}
      </View>

      {serverNotice ? (
        <View style={styles.notice}>
          <Icon name="bolt.horizontal" size={14} color="#0A84FF" />
          <Text style={styles.noticeText}>On-device voice needs the native build</Text>
          <Pressable
            onPress={() => setServerNotice(false)}
            accessibilityLabel="Dismiss"
            style={styles.noticeClose}
          >
            <Icon name="xmark" size={12} color="#0A84FF" />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.bottomBar}>
        <Pressable
          onPress={() => {
            const next = (routeIndex + 1) % routes.length;
            setRouteIndex(next);
            if (routes[next] === 'On-device') setServerNotice(true);
          }}
          accessibilityLabel="Voice pipeline"
        >
          <GlassSurface style={styles.menuPill}>
            <Text style={styles.menuLabel}>{routes[routeIndex]}</Text>
          </GlassSurface>
        </Pressable>

        <Pressable
          onPress={() => {
            setMuted((value) => !value);
            if (status === 'listening') finishListening();
          }}
          accessibilityLabel={muted ? 'Unmute' : 'Mute'}
        >
          <GlassSurface style={styles.micButton}>
            <Icon
              name={muted ? 'mic.slash.fill' : 'mic.fill'}
              size={22}
              color="#FFFFFF"
              weight="semibold"
            />
          </GlassSurface>
        </Pressable>

        <Pressable
          onPress={() => {
            const next = (speedIndex + 1) % speeds.length;
            setSpeedIndex(next);
            player.playbackRate = speeds[next];
          }}
          accessibilityLabel="Playback speed"
        >
          <GlassSurface style={styles.menuPill}>
            <Text style={styles.menuLabel}>{speeds[speedIndex].toFixed(1)}×</Text>
          </GlassSurface>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  close: { position: 'absolute', top: 14, right: 16, zIndex: 20, elevation: 20 },
  closeGlass: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  stageDocked: { flex: 0, paddingTop: 24, paddingBottom: 8, gap: 6 },
  status: { color: 'rgba(255,255,255,0.55)', fontSize: 14 },
  transcript: { paddingHorizontal: 20, gap: 14, maxHeight: 240, paddingBottom: 12 },
  transcriptDocked: { flex: 1, maxHeight: undefined, justifyContent: 'flex-end' },
  line: { fontSize: 20, lineHeight: 26 },
  userLine: { color: 'rgba(255,255,255,0.50)', fontStyle: 'italic' },
  agentLine: { color: 'rgba(255,255,255,0.94)' },
  error: { color: '#FF453A', fontSize: 13 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 28,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(10,132,255,0.16)',
  },
  noticeText: { color: '#0A84FF', fontSize: 15, fontWeight: '600', flex: 1 },
  noticeClose: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  menuPill: { height: 40, paddingHorizontal: 18, borderRadius: radii.capsule, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  micButton: { width: 78, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
