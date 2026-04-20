import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppColors } from '../theme/colors';
import { useTheme } from '../theme';

type ToastType = 'success' | 'error';

type ToastContextValue = {
  showErrorToast: (message: string) => void;
  showSuccessToast: (message: string) => void;
};

const ErrorToastContext = createContext<ToastContextValue | null>(null);
const LOGO = require('../assets/logo.png');

function makeToastStyles(colors: AppColors) {
  return StyleSheet.create({
    root: {
      position: 'absolute',
      left: 12,
      right: 12,
      alignItems: 'center',
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      borderRadius: 999,
      minHeight: 48,
      paddingHorizontal: 12,
      gap: 9,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.14,
      shadowRadius: 10,
      elevation: 6,
    },
    toastSuccess: {
      borderColor: colors.progressTrackBorder,
    },
    toastError: {
      borderColor: 'rgba(239,68,68,0.35)',
    },
    icon: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.surface,
    },
    message: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
  });
}

export function ErrorToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeToastStyles(colors), [colors]);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [message, setMessage] = useState<string>('');
  const [type, setType] = useState<ToastType>('error');
  const [visible, setVisible] = useState(false);

  const showToast = useCallback((toastType: ToastType, nextMessage: string) => {
    const trimmed = nextMessage.trim();
    if (!trimmed) return;
    setType(toastType);
    setMessage(trimmed);
    setVisible(true);
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
    }
    hideTimer.current = setTimeout(() => {
      setVisible(false);
      hideTimer.current = null;
    }, 3200);
  }, []);

  const showErrorToast = useCallback(
    (nextMessage: string) => {
      showToast('error', nextMessage);
    },
    [showToast],
  );

  const showSuccessToast = useCallback(
    (nextMessage: string) => {
      showToast('success', nextMessage);
    },
    [showToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showErrorToast,
      showSuccessToast,
    }),
    [showErrorToast, showSuccessToast],
  );

  return (
    <ErrorToastContext.Provider value={value}>
      {children}
      {visible ? (
        <View pointerEvents="none" style={[styles.root, { bottom: Math.max(14, insets.bottom + 8) }]}>
          <View style={[styles.toast, type === 'success' ? styles.toastSuccess : styles.toastError]}>
            <Image source={LOGO} style={styles.icon} resizeMode="contain" />
            <Text style={styles.message} numberOfLines={1}>
              {message}
            </Text>
          </View>
        </View>
      ) : null}
    </ErrorToastContext.Provider>
  );
}

export function useErrorToast() {
  const ctx = useContext(ErrorToastContext);
  if (!ctx) {
    throw new Error('useErrorToast must be used within ErrorToastProvider');
  }
  return ctx;
}
