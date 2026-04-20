import { useMemo } from 'react';
import { createSharedStyles } from '../styles/sharedStyles';
import { useTheme } from './ThemeContext';

export function useSharedStyles() {
  const { colors } = useTheme();
  return useMemo(() => createSharedStyles(colors), [colors]);
}
