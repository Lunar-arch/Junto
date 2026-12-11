import React, { useState } from 'react';
import { Animated, Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SkeletonBlock } from '@/components/Skeleton';

type Props = {
  uri: string;
  width: number;
  height: number;
  placeholderColor: string;
  accent: string;
  style?: StyleProp<ViewStyle>;
  radius?: number;
};

export function FadeInImage({ uri, width, height, placeholderColor, accent, style, radius = 14 }: Props) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [loaded, setLoaded] = useState(false);

  return (
    <View style={[styles.frame, { width, height, borderRadius: radius }, style]}>
      {!loaded ? (
        <View style={StyleSheet.absoluteFill}>
          <SkeletonBlock
            width={width}
            height={height}
            radius={radius}
            color={placeholderColor}
          />
          <View
            style={[
              styles.accentWash,
              { borderRadius: radius, backgroundColor: accent },
            ]}
          />
        </View>
      ) : null}
      <Animated.Image
        source={{ uri }}
        onLoad={() => {
          setLoaded(true);
          Animated.timing(opacity, {
            toValue: 1,
            duration: 260,
            useNativeDriver: true,
          }).start();
        }}
        style={{ width, height, borderRadius: radius, opacity }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  accentWash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.08 },
});
