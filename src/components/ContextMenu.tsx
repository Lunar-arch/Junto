import React from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/tokens';

export type MenuItem = {
  label: string;
  icon?: string;
  destructive?: boolean;
  onPress: () => void;
};

export type MenuAnchor = { x: number; y: number; width: number; height: number };

type Props = {
  visible: boolean;
  anchor: MenuAnchor | null;
  items: MenuItem[];
  onClose: () => void;
};

const WIDTH = 244;
const ROW_HEIGHT = 44;

export function ContextMenu({ visible, anchor, items, onClose }: Props) {
  const theme = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  if (!visible || !anchor || items.length === 0) return null;

  const height = items.length * ROW_HEIGHT + 12;
  const left = Math.min(Math.max(anchor.x + anchor.width / 2 - WIDTH / 2, 12), screenWidth - WIDTH - 12);
  let top = anchor.y + anchor.height + 8;
  if (top + height > screenHeight - 40) top = Math.max(anchor.y - height - 8, 40);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} supportedOrientations={['portrait']}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Dismiss menu">
        <View style={[styles.menu, { left, top, backgroundColor: theme.raised }]}>
          {items.map((item, index) => (
            <Pressable
              key={`${item.label}-${index}`}
              onPress={() => {
                onClose();
                requestAnimationFrame(item.onPress);
              }}
              style={({ pressed }) => [
                styles.row,
                index < items.length - 1
                  ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator }
                  : null,
                pressed ? { backgroundColor: theme.fill } : null,
              ]}
            >
              {item.icon ? (
                <Icon
                  name={item.icon}
                  size={17}
                  color={item.destructive ? '#FF453A' : theme.secondary}
                />
              ) : null}
              <Text style={[styles.label, { color: item.destructive ? '#FF453A' : theme.text }]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  menu: {
    position: 'absolute',
    width: WIDTH,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  label: { fontSize: 16 },
});
