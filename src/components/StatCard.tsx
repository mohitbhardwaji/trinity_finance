import React from 'react';
import { Text, View } from 'react-native';
import { useSharedStyles } from '../theme';

export function StatCard({
  label,
  value,
  sublabel,
  backgroundColor,
  warning = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  backgroundColor: string;
  warning?: boolean;
}) {
  const sharedStyles = useSharedStyles();
  return (
    <View
      style={[
        sharedStyles.statCardTinted,
        { backgroundColor },
        warning ? sharedStyles.statCardWarningBorder : null,
      ]}
    >
      <Text style={sharedStyles.metaText}>{label}</Text>
      <Text style={sharedStyles.statValue}>{value}</Text>
      {sublabel ? <Text style={sharedStyles.statSublabel}>{sublabel}</Text> : null}
    </View>
  );
}
