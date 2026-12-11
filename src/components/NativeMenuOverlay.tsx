import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import React, { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  actions: MenuAction[];
  onAction: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function NativeMenuOverlay({ actions, onAction, style, children }: Props) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  return (
    <View
      style={style}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) setSize({ width, height });
      }}
    >
      {children}
      {size ? (
        <MenuView
          shouldOpenOnLongPress
          actions={actions}
          onPressAction={({ nativeEvent }) => onAction(nativeEvent.event)}
          style={[styles.overlay, { width: size.width, height: size.height }]}
        >
          <View style={{ width: size.width, height: size.height }} />
        </MenuView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, top: 0, zIndex: 2 },
});
