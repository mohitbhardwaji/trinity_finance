import React from 'react';
import { Pressable, Text } from 'react-native';
import { sharedStyles } from '../styles/sharedStyles';

export function FilterChip({
  text,
  active,
  onPress,
}: {
  text: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[sharedStyles.filterChip, active && sharedStyles.filterChipActive]}
      onPress={onPress}
    >
      <Text style={[sharedStyles.filterText, active && sharedStyles.filterTextActive]}>{text}</Text>
    </Pressable>
  );
}
