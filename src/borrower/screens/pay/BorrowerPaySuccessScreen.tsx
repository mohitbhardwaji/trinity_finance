import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { BorrowerPayStackParamList } from '../../navigation/types';
import { useSharedStyles, useTheme } from '../../../theme';

const AUTO_DISMISS_MS = 2800;

export function BorrowerPaySuccessScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowerPayStackParamList>>();
  const route = useRoute<RouteProp<BorrowerPayStackParamList, 'PaySuccess'>>();
  const { amountLabel } = route.params;
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(0.4)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, gap: 20 },
        iconWrap: {
          width: 100,
          height: 100,
          borderRadius: 50,
          backgroundColor: colors.successSoft,
          alignItems: 'center',
          justifyContent: 'center',
        },
        title: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center' },
        sub: { fontSize: 15, color: colors.mutedText, textAlign: 'center', lineHeight: 22 },
        amount: { fontSize: 28, fontWeight: '800', color: colors.primary, marginTop: 4 },
        btn: {
          marginTop: 24,
          minWidth: 200,
          paddingVertical: 14,
          paddingHorizontal: 24,
          borderRadius: 14,
          backgroundColor: colors.primary,
          alignItems: 'center',
        },
        btnText: { fontSize: 16, fontWeight: '700', color: colors.white },
      }),
    [colors],
  );

  const goHome = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'PayHome' }],
      }),
    );
  };

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const t = setTimeout(() => {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'PayHome' }],
        }),
      );
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, [navigation, opacity, scale]);

  return (
    <SafeAreaView style={[sharedStyles.screen, styles.root]} edges={['bottom', 'left', 'right', 'top']}>
      <Animated.View style={[styles.iconWrap, { opacity, transform: [{ scale }] }]}>
        <Ionicons name="checkmark-circle" size={56} color={colors.successDeep} />
      </Animated.View>
      <Text style={styles.title}>Payment sent</Text>
      <Text style={styles.sub}>
        Your lender will review the amount, note, and receipts. You will see updates under Record payment.
      </Text>
      <Text style={styles.amount}>{amountLabel}</Text>
      <Pressable style={({ pressed }) => [styles.btn, pressed && { opacity: 0.9 }]} onPress={goHome}>
        <Text style={styles.btnText}>Done</Text>
      </Pressable>
    </SafeAreaView>
  );
}
