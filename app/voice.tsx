import React from 'react';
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

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Pressable style={[styles.close, { top: insets.top + 8 }]} accessibilityLabel="Close voice mode">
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
            style={[
              styles.line,
              line.isUser ? styles.userLine : styles.agentLine,
            ]}
          >
            {line.text}
          </Text>
        ))}
      </View>

      <View style={styles.bottomBar}>
        <GlassSurface style={styles.menuPill}>
          <Text style={styles.menuLabel}>On-device</Text>
        </GlassSurface>

        <GlassSurface style={styles.micButton}>
          <Icon name="mic.fill" size={22} color="#FFFFFF" weight="semibold" />
        </GlassSurface>

        <GlassSurface style={styles.menuPill}>
          <Text style={styles.menuLabel}>1.0×</Text>
        </GlassSurface>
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
  menuPill: { height: 40, paddingHorizontal: 18, borderRadius: radii.capsule, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  micButton: { width: 78, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
