import AsyncStorage from '@react-native-async-storage/async-storage';

const DISMISSED_OPTIONAL_KEY = 'trinity.app.dismissedOptionalVersion';

export async function loadDismissedOptionalVersion(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(DISMISSED_OPTIONAL_KEY);
    return v?.trim() ? v : null;
  } catch {
    return null;
  }
}

export async function saveDismissedOptionalVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_OPTIONAL_KEY, version);
  } catch {
    /* ignore */
  }
}
