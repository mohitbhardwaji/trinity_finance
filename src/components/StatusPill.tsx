import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useSharedStyles } from '../theme';
import { useTheme } from '../theme';

export function StatusPill({ status }: { status: string }) {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const map = useMemo(
    () =>
      ({
        Active: { bg: colors.successSoft, text: colors.successPillText },
        Completed: { bg: colors.successSoft, text: colors.successPillText },
        Overdue: { bg: colors.dangerSoft, text: colors.danger },
        Disputed: { bg: colors.warningSoft, text: colors.warningText },
        Pending: { bg: colors.pendingSoft, text: colors.warningText },
        Accepted: { bg: colors.successSoft, text: colors.successPillText },
        Received: { bg: colors.successSoft, text: colors.successPillText },
        Rejected: { bg: colors.dangerSoft, text: colors.danger },
        Paid: { bg: colors.successSoft, text: colors.successPillText },
        Partial: { bg: colors.warningSoft, text: colors.warningText },
        'Paid · review': { bg: colors.pendingSoft, text: colors.warningText },
        'Partial · review': { bg: colors.pendingSoft, text: colors.warningText },
        Verified: { bg: colors.successSoft, text: colors.successPillText },
      }) as Record<string, { bg: string; text: string }>,
    [colors],
  );
  return (
    <View style={[sharedStyles.pill, { backgroundColor: map[status]?.bg ?? colors.border }]}>
      <Text style={[sharedStyles.pillText, { color: map[status]?.text ?? colors.mutedText }]}>{status}</Text>
    </View>
  );
}
