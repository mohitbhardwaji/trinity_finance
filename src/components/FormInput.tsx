import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { useSharedStyles, useTheme } from '../theme';

export function FormInput({
  label,
  value,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'numeric';
}) {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  return (
    <View style={sharedStyles.inputWrap}>
      <Text style={sharedStyles.inputLabel}>{label}</Text>
      <TextInput
        style={sharedStyles.input}
        placeholder={label}
        placeholderTextColor={colors.mutedText}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
      />
    </View>
  );
}
