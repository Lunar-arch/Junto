import { useColorScheme } from 'react-native';

export type Theme = {
  scheme: 'light' | 'dark';
  canvas: string;
  surface: string;
  raised: string;
  text: string;
  secondary: string;
  tertiary: string;
  separator: string;
  fill: string;
  userBubble: string;
  accent: string;
  onAccent: string;
  glassTint: 'light' | 'dark';
};

const light: Theme = {
  scheme: 'light',
  canvas: '#FFFFFF',
  surface: '#F2F2F7',
  raised: '#FFFFFF',
  text: '#000000',
  secondary: 'rgba(60,60,67,0.60)',
  tertiary: 'rgba(60,60,67,0.30)',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(120,120,128,0.20)',
  userBubble: '#F2F2F7',
  accent: '#007AFF',
  onAccent: '#FFFFFF',
  glassTint: 'light',
};

const dark: Theme = {
  scheme: 'dark',
  canvas: '#000000',
  surface: '#1C1C1E',
  raised: '#2C2C2E',
  text: '#FFFFFF',
  secondary: 'rgba(235,235,245,0.60)',
  tertiary: 'rgba(235,235,245,0.30)',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(120,120,128,0.36)',
  userBubble: '#48484A',
  accent: '#0A84FF',
  onAccent: '#FFFFFF',
  glassTint: 'dark',
};

export function useTheme(): Theme {
  return useColorScheme() === 'light' ? light : dark;
}

export const radii = {
  pill: 22,
  card: 18,
  capsule: 999,
} as const;
