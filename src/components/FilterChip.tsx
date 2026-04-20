import React from 'react';
import { Pressable, Text } from 'react-native';
import { useSharedStyles } from '../theme';

export function FilterChip({
  text,
  active,
  onPress,
}: {
  text: string;
  active: boolean;
  onPress: () => void;
}) {
  const sharedStyles = useSharedStyles();
  return (
    <Pressable
      style={[sharedStyles.filterChip, active && sharedStyles.filterChipActive]}
      onPress={onPress}
    >
      <Text style={[sharedStyles.filterText, active && sharedStyles.filterTextActive]}>{text}</Text>
    </Pressable>
  );
}
