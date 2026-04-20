import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEME_PREFERENCE_STORAGE_KEY = 'trinity_theme_preference';

export type ThemePreference = 'system' | 'light' | 'dark';

export function parseThemePreference(raw: string | null): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

export async function loadThemePreference(): Promise<ThemePreference> {
  try {
    const raw = await AsyncStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
    return parseThemePreference(raw);
  } catch {
    return 'system';
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  void AsyncStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, preference).catch(() => {});
}
