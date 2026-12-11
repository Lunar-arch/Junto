import React from 'react';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type IconName = string;

type Props = {
  name: IconName;
  size?: number;
  color: string;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
};

const symbolMap: Record<string, string> = {
  'magnifyingglass': 'search',
  'line.3.horizontal': 'menu',
  'square.and.pencil': 'create-outline',
  'calendar.badge.clock': 'calendar-outline',
  'rectangle.split.3x1': 'albums-outline',
  'hammer': 'hammer-outline',
  'brain.head.profile': 'bulb-outline',
  'chart.bar': 'bar-chart-outline',
  'folder': 'folder-outline',
  'chevron.right': 'chevron-forward',
  'chevron.down': 'chevron-down',
  'arrow.triangle.branch': 'git-branch-outline',
  'chevron.left': 'chevron-back',
  'text.bubble': 'chatbubble-outline',
  'mic.fill': 'mic',
  'mic.slash.fill': 'mic-off',
  'arrow.up': 'arrow-up',
  'plus': 'add',
  'xmark': 'close',
  'person.crop.circle': 'person-circle-outline',
  'pin.fill': 'pin',
  'sparkles': 'sparkles-outline',
  'arrow.clockwise': 'refresh',
  'bolt.horizontal': 'flash-outline',
  'questionmark.circle': 'help-circle-outline',
  'speaker.wave.2': 'volume-high',
  'stop.fill': 'stop',
  'waveform': 'pulse-outline',
  'text.microphone': 'mic-outline',
  'cpu': 'hardware-chip-outline',
  'trash': 'trash-outline',
  'envelope': 'mail-outline',
  'checkmark': 'checkmark',
  'pencil': 'pencil',
  'camera': 'camera-outline',
  'photo': 'image-outline',
  'doc.on.doc': 'copy-outline',
};

const ioniconsMap: Record<string, string> = {
  'magnifyingglass': 'search',
  'line.3.horizontal': 'menu',
  'square.and.pencil': 'create-outline',
  'calendar.badge.clock': 'calendar-outline',
  'rectangle.split.3x1': 'albums-outline',
  'hammer': 'hammer-outline',
  'brain.head.profile': 'bulb-outline',
  'chart.bar': 'bar-chart-outline',
  'folder': 'folder-outline',
  'chevron.right': 'chevron-forward',
  'chevron.down': 'chevron-down',
  'arrow.triangle.branch': 'git-branch-outline',
  'chevron.left': 'chevron-back',
  'text.bubble': 'chatbubble-outline',
  'mic.fill': 'mic',
  'mic.slash.fill': 'mic-off',
  'arrow.up': 'arrow-up',
  'plus': 'add',
  'xmark': 'close',
  'person.crop.circle': 'person-circle-outline',
  'pin.fill': 'pin',
  'sparkles': 'sparkles-outline',
  'arrow.clockwise': 'refresh',
  'bolt.horizontal': 'flash-outline',
  'questionmark.circle': 'help-circle-outline',
  'speaker.wave.2': 'volume-high',
  'stop.fill': 'stop',
  'waveform': 'pulse-outline',
  'text.microphone': 'mic-outline',
  'cpu': 'hardware-chip-outline',
  'trash': 'trash-outline',
  'envelope': 'mail-outline',
  'checkmark': 'checkmark',
  'pencil': 'pencil',
  'camera': 'camera-outline',
  'photo': 'image-outline',
  'doc.on.doc': 'copy-outline',
};

export function Icon({ name, size = 21, color, weight = 'semibold' }: Props) {
  if (Platform.OS === 'ios') {
    const { SymbolView } = require('expo-symbols');
    return (
      <SymbolView
        name={name}
        size={size}
        tintColor={color}
        weight={weight}
        resizeMode="scaleAspectFit"
        style={{ width: size, height: size }}
      />
    );
  }

  return <Ionicons name={(ioniconsMap[name] ?? 'ellipse') as never} size={size} color={color} />;
}

export { symbolMap };
