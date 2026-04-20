import React, { createContext, useCallback, useContext, useMemo } from 'react';
import type { ColorSchemeName } from 'react-native';
// import { useColorScheme } from 'react-native';
import type { AppColors } from './colors';
import { getColors } from './colors';
// import { loadThemePreference, saveThemePreference } from './themePreferenceStorage';
import type { ThemePreference } from './themePreferenceStorage';

export type AppColorScheme = 'light' | 'dark';

type ThemeContextValue = {
  colors: AppColors;
  colorScheme: AppColorScheme;
  isDark: boolean;
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Dark mode is off: always light palette and `isDark === false`.
 * To restore system/saved theme, uncomment the block in ThemeProvider below and wire `resolvedScheme` again.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  /*
  const systemScheme = useColorScheme();
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let cancelled = false;
    loadThemePreference().then(pref => {
      if (!cancelled) setThemePreferenceState(pref);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setThemePreference = useCallback((preference: ThemePreference) => {
    setThemePreferenceState(preference);
    saveThemePreference(preference);
  }, []);

  const resolvedScheme: ColorSchemeName = useMemo(() => {
    if (themePreference === 'light') return 'light';
    if (themePreference === 'dark') return 'dark';
    return systemScheme;
  }, [themePreference, systemScheme]);
  */

  const themePreference: ThemePreference = 'light';
  const setThemePreference = useCallback((_preference: ThemePreference) => {
    // saveThemePreference(preference);
  }, []);

  const resolvedScheme: ColorSchemeName = 'light';
  const colorScheme: AppColorScheme = 'light';
  const isDark = false;
  const colors = useMemo(() => getColors(resolvedScheme), [resolvedScheme]);

  const value = useMemo(
    () => ({
      colors,
      colorScheme,
      isDark,
      themePreference,
      setThemePreference,
    }),
    [colors, themePreference, setThemePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
