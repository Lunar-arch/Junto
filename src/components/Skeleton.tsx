import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

type BlockProps = {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  color: string;
  style?: object;
};

export function SkeletonBlock({ width, height, radius = 6, color, style }: BlockProps) {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.85, duration: 760, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 760, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: color, opacity: pulse },
        style,
      ]}
    />
  );
}

type SessionSkeletonProps = { color: string; background: string; count?: number };

export function SessionListSkeleton({ color, background, count = 6 }: SessionSkeletonProps) {
  return (
    <View style={{ paddingHorizontal: 24, gap: 18, paddingTop: 8 }}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={{ gap: 7 }}>
          <SkeletonBlock width={`${58 + ((index * 13) % 28)}%`} height={15} color={color} />
          <SkeletonBlock width={`${34 + ((index * 9) % 18)}%`} height={10} color={color} />
        </View>
      ))}
    </View>
  );
}

type ChatSkeletonProps = { color: string; count?: number };

export function ChatTranscriptSkeleton({ color, count = 7 }: ChatSkeletonProps) {
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 74, gap: 16 }}>
      {Array.from({ length: count }).map((_, index) => {
        const isUser = index % 3 === 1;
        return (
          <View
            key={index}
            style={{ alignItems: isUser ? 'flex-end' : 'flex-start', gap: 6 }}
          >
            {!isUser ? <SkeletonBlock width={14} height={10} color={color} radius={3} /> : null}
            <SkeletonBlock
              width={`${isUser ? 42 + ((index * 11) % 24) : 62 + ((index * 7) % 26)}%`}
              height={isUser ? 34 : 12}
              radius={isUser ? 18 : 6}
              color={color}
            />
            {!isUser ? (
              <SkeletonBlock width={`${48 + ((index * 5) % 30)}%`} height={12} color={color} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
