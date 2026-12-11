import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  actions: MenuAction[];
  onAction: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function NativeMenuButton({ actions, onAction, style, children }: Props) {
  return (
    <View style={style}>
      {children}
      <MenuView
        actions={actions}
        onPressAction={({ nativeEvent }) => onAction(nativeEvent.event)}
        style={styles.overlay}
      >
        <View style={styles.overlay} />
      </MenuView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
});
