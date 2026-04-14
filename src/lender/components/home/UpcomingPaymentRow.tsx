import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../../theme';
import { formatInr, initials } from '../../../utils/currency';
import type { UpcomingPayRow } from '../../utils/lenderHomeLists';
import { formatDueLabel, parseLocalDay, startOfDay } from '../../utils/lenderHomeLists';

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

export function UpcomingPaymentRow({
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
  const due = parseLocalDay(row.dueDate);
  const isOverdue = due < startOfDay(new Date());
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        featured && styles.rowFeatured,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${row.borrowerName}, due ${formatDueLabel(row.dueDate)}`}
    >
      <View style={[styles.avatar, { borderColor: AVATAR_RING[index % AVATAR_RING.length] }]}>
        <Text style={styles.avatarText}>{initials(row.borrowerName)}</Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.primary} numberOfLines={1}>
          {row.borrowerName}
        </Text>
        <Text style={styles.secondary} numberOfLines={1}>
          {formatDueLabel(row.dueDate)}
          {isOverdue ? ' · Overdue' : ''}
        </Text>
        <Text style={styles.tertiary} numberOfLines={1}>
          {row.agreementTitle}
        </Text>
      </View>
      <Text style={[styles.amount, isOverdue && styles.amountOverdue]}>{formatInr(row.amount)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  amount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  amountOverdue: { color: colors.danger },
});
