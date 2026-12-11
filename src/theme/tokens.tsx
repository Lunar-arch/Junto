import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export type Appearance = 'system' | 'light' | 'dark';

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

export const accentOptions = [
  { key: 'blue', name: 'Blue', color: '#007AFF' },
  { key: 'indigo', name: 'Indigo', color: '#5856D6' },
  { key: 'purple', name: 'Purple', color: '#AF52DE' },
  { key: 'pink', name: 'Pink', color: '#FF2D55' },
  { key: 'red', name: 'Red', color: '#FF3B30' },
  { key: 'orange', name: 'Orange', color: '#FF9500' },
  { key: 'yellow', name: 'Yellow', color: '#FFCC00' },
  { key: 'green', name: 'Green', color: '#34C759' },
  { key: 'teal', name: 'Teal', color: '#30B0C7' },
] as const;

export type AccentKey = (typeof accentOptions)[number]['key'];

const lightBase = {
  canvas: '#FFFFFF',
  surface: '#F2F2F7',
  raised: '#FFFFFF',
  text: '#000000',
  secondary: 'rgba(60,60,67,0.60)',
  tertiary: 'rgba(60,60,67,0.30)',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(120,120,128,0.20)',
  userBubble: '#F2F2F7',
};

const darkBase = {
  canvas: '#000000',
  surface: '#1C1C1E',
  raised: '#2C2C2E',
  text: '#FFFFFF',
  secondary: 'rgba(235,235,245,0.60)',
  tertiary: 'rgba(235,235,245,0.30)',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(120,120,128,0.36)',
  userBubble: '#48484A',
};

function buildTheme(scheme: 'light' | 'dark', accent: string): Theme {
  const base = scheme === 'light' ? lightBase : darkBase;
  return {
    scheme,
    ...base,
    accent,
    onAccent: accent === '#FFCC00' ? '#000000' : '#FFFFFF',
    glassTint: scheme,
  };
}

type ThemeContextValue = {
  theme: Theme;
  appearance: Appearance;
  setAppearance: (value: Appearance) => void;
  accentKey: AccentKey;
  setAccentKey: (value: AccentKey) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: buildTheme('dark', '#007AFF'),
  appearance: 'system',
  setAppearance: () => {},
  accentKey: 'blue',
  setAccentKey: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>('system');
  const [accentKey, setAccentState] = useState<AccentKey>('blue');

  useEffect(() => {
    SecureStore.getItemAsync('junto.appearance').then((value) => {
      if (value === 'light' || value === 'dark' || value === 'system') setAppearanceState(value);
    });
    SecureStore.getItemAsync('junto.accent').then((value) => {
      if (value && accentOptions.some((option) => option.key === value)) {
        setAccentState(value as AccentKey);
      }
    });
  }, []);

  const setAppearance = useCallback((value: Appearance) => {
    setAppearanceState(value);
    SecureStore.setItemAsync('junto.appearance', value);
  }, []);

  const setAccentKey = useCallback((value: AccentKey) => {
    setAccentState(value);
    SecureStore.setItemAsync('junto.accent', value);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const scheme = appearance === 'system' ? (system === 'light' ? 'light' : 'dark') : appearance;
    const accent = accentOptions.find((option) => option.key === accentKey)?.color ?? '#007AFF';
    return {
      theme: buildTheme(scheme, accent),
      appearance,
      setAppearance,
      accentKey,
      setAccentKey,
    };
  }, [accentKey, appearance, setAccentKey, setAppearance, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}

export function useThemeControls() {
  return useContext(ThemeContext);
}

export const radii = {
  pill: 22,
  card: 18,
  capsule: 999,
} as const;
