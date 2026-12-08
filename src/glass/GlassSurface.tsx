import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';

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
  opaqueFallbackColor = colors.surface,
}: Props) {
  const reduceTransparency = useReduceTransparency();

  if (reduceTransparency) {
    return (
      <View style={[{ backgroundColor: opaqueFallbackColor }, style]}>
        {children}
      </View>
    );
  }

  if (hasSystemGlass && glass) {
    const GlassView = glass.GlassView as React.ComponentType<Record<string, unknown>>;
    return (
      <GlassView
        glassEffectStyle={effect}
        tintColor={tintColor}
        isInteractive={interactive}
        style={style}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <BlurView
      intensity={Platform.OS === 'android' ? 40 : 55}
      tint="dark"
      style={[styles.rim, { borderColor: tintColor ?? 'rgba(255,255,255,0.14)' }, style]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  rim: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(23,23,27,0.55)',
  },
});
