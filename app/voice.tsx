import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DotShader } from '@/components/DotShader';
import { Icon } from '@/components/Icon';
import { GlassSurface } from '@/glass/GlassSurface';
import { radii } from '@/theme/tokens';

const transcript = [
  { isUser: true, text: 'Pull up the design review thread.' },
  { isUser: false, text: 'I have it. You left off on the header padding.' },
];

const routes = ['On-device', 'Server'] as const;
const speeds = [0.9, 1.0, 1.1, 1.2] as const;

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [muted, setMuted] = useState(false);
  const [routeIndex, setRouteIndex] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [serverNotice, setServerNotice] = useState(false);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Pressable
        onPress={() => router.back()}
        style={[styles.close, { top: insets.top + 8 }]}
        accessibilityLabel="Close voice mode"
      >
        <GlassSurface style={styles.closeGlass}>
          <Icon name="xmark" size={17} color="#FFFFFF" weight="semibold" />
        </GlassSurface>
      </Pressable>

      <View style={styles.stage}>
        <DotShader size={260} tint="#0A84FF" background="#000000" interactive />
      </View>

      <View style={styles.transcript}>
        {transcript.map((line, index) => (
          <Text
            key={index}
            style={[styles.line, line.isUser ? styles.userLine : styles.agentLine]}
          >
            {line.text}
          </Text>
        ))}
      </View>

      {serverNotice ? (
        <View style={styles.notice}>
          <Icon name="bolt.horizontal" size={14} color="#0A84FF" />
          <Text style={styles.noticeText}>No live stream provider</Text>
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
            if (routes[next] === 'Server') setServerNotice(true);
          }}
          accessibilityLabel="Voice pipeline"
        >
          <GlassSurface style={styles.menuPill}>
            <Text style={styles.menuLabel}>{routes[routeIndex]}</Text>
          </GlassSurface>
        </Pressable>

        <Pressable
          onPress={() => setMuted((value) => !value)}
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
          onPress={() => setSpeedIndex((index) => (index + 1) % speeds.length)}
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
  close: { position: 'absolute', top: 14, right: 16, zIndex: 2 },
  closeGlass: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  transcript: { paddingHorizontal: 20, gap: 14, maxHeight: 240, paddingBottom: 12 },
  line: { fontSize: 20, lineHeight: 26 },
  userLine: { color: 'rgba(255,255,255,0.50)', fontStyle: 'italic' },
  agentLine: { color: 'rgba(255,255,255,0.94)' },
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
