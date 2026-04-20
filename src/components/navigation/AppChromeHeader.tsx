import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import { useAppSelector } from '../../store/hooks';
import { profileInitials } from '../../utils/currency';

function makeHeaderStyles(colors: AppColors) {
  return StyleSheet.create({
    headerIconWrap: {
      paddingHorizontal: 8,
      paddingVertical: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    profileCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileLetter: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.primary,
    },
    bellDot: {
      position: 'absolute',
      top: 8,
      right: 10,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.danger,
      borderWidth: 2,
      borderColor: colors.bg,
    },
    tabRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
      minHeight: 48,
    },
    tabTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.3,
      paddingHorizontal: 8,
    },
  });
}

export function HeaderBell() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeHeaderStyles(colors), [colors]);
  return (
    <Pressable
      style={styles.headerIconWrap}
      hitSlop={10}
      accessibilityLabel="Notifications"
      onPress={() => navigation.navigate('Notifications' as never)}
    >
      <Ionicons name="notifications-outline" size={22} color={colors.text} />
      <View style={styles.bellDot} />
    </Pressable>
  );
}

export function LenderProfileChip() {
  const navigation = useNavigation();
  const fullName = useAppSelector(s => s.auth.fullName);
  const label = profileInitials(fullName, 'L');
  const { colors } = useTheme();
  const styles = useMemo(() => makeHeaderStyles(colors), [colors]);
  return (
    <Pressable
      style={styles.headerIconWrap}
      hitSlop={10}
      accessibilityLabel="Lender profile"
      onPress={() => navigation.navigate('Settings' as never)}
    >
      <View style={styles.profileCircle}>
        <Text style={styles.profileLetter}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function BorrowerProfileChip() {
  const navigation = useNavigation();
  const fullName = useAppSelector(s => s.auth.fullName);
  const label = profileInitials(fullName, 'B');
  const { colors } = useTheme();
  const styles = useMemo(() => makeHeaderStyles(colors), [colors]);
  return (
    <Pressable
      style={styles.headerIconWrap}
      hitSlop={10}
      accessibilityLabel="Borrower profile"
      onPress={() => navigation.navigate('Settings' as never)}
    >
      <View style={styles.profileCircle}>
        <Text style={styles.profileLetter}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** Inline header for tab roots that use headerShown: false */
export function TabScreenHeader({
  title,
  variant,
}: {
  title: string;
  variant: 'lender' | 'borrower';
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeHeaderStyles(colors), [colors]);
  return (
    <View style={styles.tabRow}>
      {variant === 'lender' ? <LenderProfileChip /> : <BorrowerProfileChip />}
      <Text style={styles.tabTitle} numberOfLines={1}>
        {title}
      </Text>
      <HeaderBell />
    </View>
  );
}

export function lenderStackScreenOptions(colors: AppColors): NativeStackNavigationOptions {
  return {
    headerTitleAlign: 'center',
    headerBackVisible: false,
    headerLeft: () => <LenderProfileChip />,
    headerRight: () => <HeaderBell />,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.text,
  };
}

export function borrowerStackScreenOptions(colors: AppColors): NativeStackNavigationOptions {
  return {
    headerTitleAlign: 'center',
    headerBackVisible: false,
    headerLeft: () => <BorrowerProfileChip />,
    headerRight: () => <HeaderBell />,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.text,
  };
}
