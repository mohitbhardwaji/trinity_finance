import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { sharedStyles } from '../../styles/sharedStyles';
import { colors } from '../../theme';

export function NotificationsScreen() {
  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <View style={styles.empty}>
        <View style={styles.iconCircle}>
          <Ionicons name="notifications-outline" size={40} color={colors.mutedText} />
        </View>
        <Text style={styles.title}>No notifications yet</Text>
        <Text style={styles.sub}>
          Payment reminders, agreement updates, and messages from counterparties will appear here when the
          notification service is connected.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  sub: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 320,
  },
});
