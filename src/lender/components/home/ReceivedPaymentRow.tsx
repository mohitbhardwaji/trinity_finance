import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../../theme/colors';
import { useTheme } from '../../../theme';
import { formatInr, initials } from '../../../utils/currency';
import type { UpcomingPayRow } from '../../utils/lenderHomeLists';
import { formatDueLabel, formatPaidAtLabel } from '../../utils/lenderHomeLists';

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

export function ReceivedPaymentRow({
  row,
  index,
  featured,
  onPress,
}: {
  row: UpcomingPayRow;
  index: number;
  featured?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeReceivedPaymentRowStyles(colors), [colors]);
  const hasBorrower = Boolean(row.borrowerName?.trim());
  const headline = hasBorrower ? row.borrowerName : row.agreementTitle;
  const secondary = hasBorrower
    ? `Received · ${formatDueLabel(row.dueDate)}`
    : row.paidAt
      ? `${row.statusLabel ?? 'Paid'} · ${formatPaidAtLabel(row.paidAt)}`
      : `${row.statusLabel ?? 'Due'} · ${formatDueLabel(row.dueDate)}`;
  const tertiary = hasBorrower ? row.agreementTitle : null;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        featured && styles.rowFeatured,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${headline}, ${secondary}`}
    >
      <View style={[styles.avatar, { borderColor: AVATAR_RING[index % AVATAR_RING.length] }]}>
        <Text style={styles.avatarText}>{initials(headline)}</Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.primary} numberOfLines={1}>
          {headline}
        </Text>
        <Text style={styles.secondary} numberOfLines={2}>
          {secondary}
        </Text>
        {tertiary ? (
          <Text style={styles.tertiary} numberOfLines={1}>
            {tertiary}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text style={[styles.amount, { color: colors.pistaDeep }]}>{formatInr(row.amount)}</Text>
        <Pressable
          onPress={onPress}
          hitSlop={10}
          style={({ pressed }) => [styles.acceptBtn, pressed && { opacity: 0.9 }]}
          accessibilityRole="button"
          accessibilityLabel="Open agreement"
        >
          <Ionicons name="checkmark-circle" size={20} color={colors.pistaDeep} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function makeReceivedPaymentRowStyles(colors: AppColors) {
  return StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowFeatured: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  rowPressed: { opacity: 0.92 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  mid: { flex: 1, minWidth: 0 },
  primary: { fontSize: 15, fontWeight: '700', color: colors.text },
  secondary: { marginTop: 3, fontSize: 12, color: colors.mutedText, fontWeight: '500' },
  tertiary: { marginTop: 2, fontSize: 12, color: colors.mutedText, fontWeight: '500' },
  right: { alignItems: 'flex-end', gap: 6 },
  amount: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  acceptBtn: {
    padding: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(22,163,74,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(22,163,74,0.18)',
  },
  });
}

