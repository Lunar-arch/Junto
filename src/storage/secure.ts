import * as SecureStore from 'expo-secure-store';

import type { HostConfig } from '@/networking/host';

const hostKey = 'hermex.host';

export async function loadHost(): Promise<HostConfig | null> {
  const raw = await SecureStore.getItemAsync(hostKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as HostConfig;
  } catch {
    return null;
  }
}

export async function saveHost(host: HostConfig): Promise<void> {
  await SecureStore.setItemAsync(hostKey, JSON.stringify(host));
}

export async function clearHost(): Promise<void> {
  await SecureStore.deleteItemAsync(hostKey);
}
