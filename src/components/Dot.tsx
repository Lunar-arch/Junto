import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

type DotProps = {
  size?: number;
  asleep?: boolean;
};

export function Dot({ size = 56, asleep = false }: DotProps) {
  const eyeWidth = Math.max(3, size * 0.05);
  const eyeHeight = Math.max(7, size * (asleep ? 0.02 : 0.13));
  const eyeGap = Math.max(6, size * 0.11);

  return (
    <View
      style={{
        width: size,
        height: size,
        shadowColor: colors.accent,
        shadowOpacity: 0.35,
        shadowRadius: size * 0.22,
        shadowOffset: { width: 0, height: 0 },
      }}
    >
      <View
        style={[
          styles.sphere,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
      >
        <View
          style={{
            position: 'absolute',
            top: -size * 0.17,
            left: -size * 0.13,
            width: size * 0.7,
            height: size * 0.7,
            borderRadius: size * 0.35,
            backgroundColor: '#FFFFFF',
            opacity: 0.16,
          }}
        />
        <View style={{ flexDirection: 'row', gap: eyeGap }}>
          <View
            style={{
              width: eyeWidth,
              height: eyeHeight,
              borderRadius: eyeWidth / 2,
              backgroundColor: '#3B1F08',
            }}
          />
          <View
            style={{
              width: eyeWidth,
              height: eyeHeight,
              borderRadius: eyeWidth / 2,
              backgroundColor: '#3B1F08',
            }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sphere: {
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
