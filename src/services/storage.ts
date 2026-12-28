import AsyncStorage from '@react-native-async-storage/async-storage';

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const defaultAdapter: StorageAdapter = {
  getItem: (k) => AsyncStorage.getItem(k),
  setItem: (k, v) => AsyncStorage.setItem(k, v),
  removeItem: (k) => AsyncStorage.removeItem(k),
};

export async function readJson<T>(
  key: string,
  fallback: T,
  adapter: StorageAdapter = defaultAdapter
): Promise<T> {
  try {
    const raw = await adapter.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson<T>(
  key: string,
  value: T,
  adapter: StorageAdapter = defaultAdapter
): Promise<void> {
  await adapter.setItem(key, JSON.stringify(value));
}

export async function removeKey(
  key: string,
  adapter: StorageAdapter = defaultAdapter
): Promise<void> {
  await adapter.removeItem(key);
}
