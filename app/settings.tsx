import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useState } from 'react';
import { ActionSheetIOS, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { loadHost, saveHost } from '@/storage/secure';
import { accentOptions, useTheme, useThemeControls, type Appearance } from '@/theme/tokens';
import type { HostConfig } from '@/networking/host';

const appearances: { key: Appearance; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { appearance, setAppearance, accentKey, setAccentKey } = useThemeControls();
  const [host, setHost] = useState<HostConfig | null>(null);
  const [defaultModel, setDefaultModel] = useState('Hermes 4');
  const [thinking, setThinking] = useState('Medium');
  const [haptics, setHaptics] = useState(true);

  useEffect(() => {
    SecureStore.getItemAsync('junto.defaultModel').then((value) => {
      if (value) setDefaultModel(value);
    });
    SecureStore.getItemAsync('junto.thinking').then((value) => {
      if (value) setThinking(value);
    });
    SecureStore.getItemAsync('junto.haptics').then((value) => {
      if (value) setHaptics(value !== 'off');
    });
  }, []);

  const choose = (title: string, options: string[], current: string, apply: (value: string) => void) => {
    if (Platform.OS !== 'ios') return;
    const list = ['Cancel', ...options];
    ActionSheetIOS.showActionSheetWithOptions(
      { options: list, cancelButtonIndex: 0, title },
      (index) => {
        if (index > 0) apply(list[index]);
      }
    );
  };

  useEffect(() => {
    loadHost().then(setHost);
  }, []);

  return (
    <ScrollView
      style={{ backgroundColor: theme.canvas }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.sectionTitle, { color: theme.secondary }]}>APPEARANCE</Text>
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        {appearances.map((option, index) => (
          <Pressable
            key={option.key}
            onPress={() => setAppearance(option.key)}
            style={[
              styles.row,
              index < appearances.length - 1 ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator } : null,
            ]}
          >
            <Text style={[styles.rowLabel, { color: theme.text }]}>{option.label}</Text>
            {appearance === option.key ? (
              <Text style={[styles.check, { color: theme.accent }]}>✓</Text>
            ) : null}
          </Pressable>
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.secondary }]}>ACCENT COLOR</Text>
      <View style={[styles.card, styles.accentCard, { backgroundColor: theme.surface }]}>
        {accentOptions.map((option) => {
          const selected = option.key === accentKey;
          return (
            <Pressable
              key={option.key}
              onPress={() => setAccentKey(option.key)}
              accessibilityLabel={option.name}
              style={[
                styles.swatch,
                { backgroundColor: option.color },
                selected ? { borderColor: theme.text, borderWidth: 2 } : null,
              ]}
            >
              {selected ? <Text style={[styles.swatchCheck, { color: option.key === 'yellow' ? '#000000' : '#FFFFFF' }]}>✓</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.secondary }]}>CHAT</Text>
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <Pressable
          style={styles.row}
          onPress={() =>
            choose('Default model', ['Hermes 4', 'Hermes 4 Turbo', 'GPT-5', 'Claude Sonnet'], defaultModel, (value) => {
              setDefaultModel(value);
              SecureStore.setItemAsync('junto.defaultModel', value);
            })
          }
        >
          <Text style={[styles.rowLabel, { color: theme.text }]}>Default model</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>{defaultModel}</Text>
        </Pressable>
        <Pressable
          style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}
          onPress={() =>
            choose('Thinking effort', ['Low', 'Medium', 'High'], thinking, (value) => {
              setThinking(value);
              SecureStore.setItemAsync('junto.thinking', value);
            })
          }
        >
          <Text style={[styles.rowLabel, { color: theme.text }]}>Thinking effort</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>{thinking}</Text>
        </Pressable>
        <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>Haptics</Text>
          <Switch
            value={haptics}
            onValueChange={(value) => {
              setHaptics(value);
              SecureStore.setItemAsync('junto.haptics', value ? 'on' : 'off');
            }}
          />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.secondary }]}>SERVER</Text>
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>Host</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]} numberOfLines={1}>
            {host?.baseURL ?? 'Not connected'}
          </Text>
        </View>
        <Pressable
          style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}
          onPress={() =>
            choose('Active profile', ['default', 'archimedes', 'junto', 'hermes'], host?.profile ?? 'default', async (value) => {
              if (!host) return;
              const next = { ...host, profile: value };
              setHost(next);
              await saveHost(next);
            })
          }
        >
          <Text style={[styles.rowLabel, { color: theme.text }]}>Profile</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]} numberOfLines={1}>
            {host?.profile ?? 'default'}
          </Text>
        </Pressable>
        <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>Auth</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>
            {host?.token ? 'Token saved' : 'No token'}
          </Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.secondary }]}>ABOUT</Text>
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>Junto</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>0.1.0</Text>
        </View>
        <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>Adapted from</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>Hermex · MIT</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 60, gap: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 2, marginLeft: 4, letterSpacing: 0.4 },
  card: { borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 46, gap: 12 },
  rowLabel: { fontSize: 16 },
  rowValue: { fontSize: 14, flexShrink: 1, textAlign: 'right' },
  check: { fontSize: 17, fontWeight: '600' },
  accentCard: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 16 },
  swatch: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  swatchCheck: { fontSize: 15, fontWeight: '700' },
});
