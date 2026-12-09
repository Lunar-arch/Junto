import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassSurface } from '@/glass/GlassSurface';
import { colors, radii } from '@/theme/tokens';

const transcript = [
  { role: 'user', text: 'Pull up the design review thread.' },
  { role: 'agent', text: 'I have it. You left off on the header padding.' },
];

export default function VoiceScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.name}>Junto</Text>
        <Text style={styles.status}>Listening</Text>
      </View>

      <View style={styles.orbStage}>
        <View style={styles.glow} />
        <View style={styles.orb}>
          <View style={styles.highlight} />
          <View style={styles.eyes}>
            <View style={styles.eye} />
            <View style={styles.eye} />
          </View>
        </View>
      </View>

      <View style={styles.transcript}>
        {transcript.map((line, index) => (
          <Text
            key={index}
            style={[styles.line, line.role === 'user' ? styles.userLine : styles.agentLine]}
          >
            {line.text}
          </Text>
        ))}
      </View>

      <View style={styles.bottomBar}>
        <GlassSurface style={styles.routePill}>
          <Text style={styles.routeLabel}>On-device</Text>
        </GlassSurface>
        <Pressable style={styles.micButton} accessibilityLabel="Mute">
          <Text style={styles.micGlyph}>●</Text>
        </Pressable>
        <GlassSurface style={styles.routePill}>
          <Text style={styles.routeLabel}>1.0×</Text>
        </GlassSurface>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050506' },
  header: { alignItems: 'center', paddingTop: 12, gap: 4 },
  name: { color: colors.textPrimary, fontSize: 22, fontWeight: '600' },
  status: { color: colors.textSecondary, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  orbStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: colors.accent,
    opacity: 0.10,
  },
  orb: {
    width: 232,
    height: 232,
    borderRadius: 116,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    top: -40,
    left: -30,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#FFFFFF',
    opacity: 0.16,
  },
  eyes: { flexDirection: 'row', gap: 26, marginTop: 4 },
  eye: { width: 11, height: 30, borderRadius: 6, backgroundColor: '#3B1F08' },
  transcript: { paddingHorizontal: 28, gap: 10, paddingBottom: 12 },
  line: { fontSize: 16, lineHeight: 22 },
  userLine: { color: 'rgba(255,255,255,0.55)', fontStyle: 'italic' },
  agentLine: { color: 'rgba(255,255,255,0.92)' },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  routePill: { borderRadius: radii.capsule, paddingHorizontal: 16, paddingVertical: 9 },
  routeLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '500' },
  micButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micGlyph: { color: colors.textPrimary, fontSize: 18 },
});
