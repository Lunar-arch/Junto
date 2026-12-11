import AsyncStorage from '@react-native-async-storage/async-storage';

export async function cacheValue(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Cache writes are best effort.
  }
}

export async function readCached<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function sessionsCacheKey(baseURL: string, profile?: string): string {
  return `junto.sessions:${baseURL}:${profile ?? 'default'}`;
}

export function transcriptCacheKey(baseURL: string, sessionID: string): string {
  return `junto.transcript:${baseURL}:${sessionID}`;
}
