import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/tokens';

import { glass, hasSystemGlass, useReduceTransparency } from './material';

type GlassEffect = 'regular' | 'clear';

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tintColor?: string;
  effect?: GlassEffect;
  interactive?: boolean;
  opaqueFallbackColor?: string;
};

export function GlassSurface({
  children,
  style,
  tintColor,
  effect = 'regular',
  interactive = false,
  opaqueFallbackColor,
}: Props) {
  const theme = useTheme();
  const reduceTransparency = useReduceTransparency();

  if (reduceTransparency) {
    return (
      <View style={[{ backgroundColor: opaqueFallbackColor ?? theme.surface }, style]}>
        {children}
      </View>
    );
  }

  if (hasSystemGlass && glass) {
    const GlassView = glass.GlassView as React.ComponentType<Record<string, unknown>>;
    const rimColor =
      tintColor ??
      (theme.scheme === 'light' ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.14)');
    const glassTint =
      tintColor ??
      (theme.scheme === 'light' ? 'rgba(255,255,255,0.45)' : undefined);
    return (
      <View style={[styles.clip, style, { borderWidth: StyleSheet.hairlineWidth, borderColor: rimColor }]}>
        <GlassView
          glassEffectStyle={effect}
          tintColor={glassTint}
          isInteractive={interactive}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.rim,
        {
          borderColor: tintColor ?? 'rgba(255,255,255,0.14)',
          backgroundColor:
            Platform.OS === 'android'
              ? theme.surface
              : theme.scheme === 'dark'
                ? 'rgba(24,24,26,0.86)'
                : 'rgba(249,249,249,0.9)',
        },
        style,
      ]}
    >
      {Platform.OS === 'ios' ? (
        <BlurView
          intensity={55}
          tint={theme.glassTint}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: 'transparent' }]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  rim: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(120,120,128,0.12)',
  },
});
