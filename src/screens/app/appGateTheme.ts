import { StyleSheet } from 'react-native';
import type { AppColors } from '../../theme/colors';

export function createAppGateStyles(colors: AppColors) {
  return StyleSheet.create({
    root: {
      ...StyleSheet.absoluteFill,
      zIndex: 20,
    },
    safeFill: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 22,
    },
    lottie: {
      width: 220,
      height: 220,
      marginBottom: 4,
    },
    title: {
      fontSize: 26,
      fontWeight: '800',
      textAlign: 'center',
      color: colors.text,
      letterSpacing: -0.3,
    },
    message: {
      fontSize: 15,
      textAlign: 'center',
      marginTop: 12,
      lineHeight: 22,
      maxWidth: 340,
      color: colors.mutedText,
    },
    estimated: {
      marginTop: 10,
      fontSize: 13,
      textAlign: 'center',
      color: colors.primaryMuted,
      fontWeight: '600',
    },
    primaryBtn: {
      marginTop: 26,
      borderRadius: 999,
      backgroundColor: colors.primary,
      paddingHorizontal: 32,
      paddingVertical: 14,
      minWidth: 200,
      alignItems: 'center',
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 16,
    },
    secondaryHint: {
      marginTop: 14,
      fontSize: 12,
      textAlign: 'center',
      color: colors.mutedText,
      maxWidth: 300,
    },
  });
}
