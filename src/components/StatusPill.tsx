import React from 'react';
import { Text, View } from 'react-native';
import { colors } from '../theme';
import { sharedStyles } from '../styles/sharedStyles';

export function StatusPill({ status }: { status: string }) {
  const map = {
    Active: { bg: colors.successSoft, text: colors.successPillText },
    Completed: { bg: colors.successSoft, text: colors.successPillText },
    Overdue: { bg: colors.dangerSoft, text: colors.danger },
    Disputed: { bg: colors.warningSoft, text: colors.warningText },
    Pending: { bg: colors.pendingSoft, text: colors.warningText },
    Accepted: { bg: colors.successSoft, text: colors.successPillText },
    Received: { bg: colors.successSoft, text: colors.successPillText },
    Rejected: { bg: colors.dangerSoft, text: colors.danger },
  } as Record<string, { bg: string; text: string }>;
  return (
    <View style={[sharedStyles.pill, { backgroundColor: map[status]?.bg ?? colors.border }]}>
      <Text style={[sharedStyles.pillText, { color: map[status]?.text ?? colors.mutedText }]}>{status}</Text>
    </View>
  );
}
