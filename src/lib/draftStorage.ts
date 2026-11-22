import AsyncStorage from '@react-native-async-storage/async-storage';

export function removeDraftStorage(key: string): Promise<void> {
  return AsyncStorage.removeItem(key);
}

export async function readDraftStorage(key: string): Promise<string | null> {
  return AsyncStorage.getItem(key);
}

export async function writeDraftStorage(key: string, value: string, expected: string | null): Promise<void> {
  if (await AsyncStorage.getItem(key) !== expected) throw new Error('Drafts changed in another writing space.');
  await AsyncStorage.setItem(key, value);
}
