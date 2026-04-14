import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppSelector } from '../../store/hooks';
import { sharedStyles } from '../../styles/sharedStyles';
import { colors } from '../../theme';

export function AccountScreen() {
  const { currentUserId, agreements, auth } = useAppSelector(s => s);

  const profile = useMemo(() => {
    let name = 'You';
    let phone = '+91 —';
    for (const a of agreements) {
      const you = a.lender.id === currentUserId ? a.lender : a.borrower.id === currentUserId ? a.borrower : null;
      if (you) {
        name = you.name;
        phone = you.phone;
        break;
      }
    }
    return {
      name,
      phone,
      role: auth.persona,
    };
  }, [agreements, currentUserId, auth.persona]);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <View style={styles.wrap}>
        <View style={styles.avatar}>
          <Text style={styles.avatarLetter}>{profile.role === 'Lender' ? 'L' : 'B'}</Text>
        </View>
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.meta}>{profile.phone}</Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{profile.role}</Text>
        </View>
        <Text style={styles.hint}>
          Account details are stored on this device for the demo. A production build would sync profile and KYC
          from your backend.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: 24,
    gap: 8,
    alignItems: 'center',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  meta: {
    fontSize: 15,
    color: colors.mutedText,
  },
  pill: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.purpleSoft,
    borderWidth: 1,
    borderColor: colors.purpleBorder,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.purple,
    textTransform: 'capitalize',
  },
  hint: {
    marginTop: 24,
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 19,
    textAlign: 'center',
  },
});
